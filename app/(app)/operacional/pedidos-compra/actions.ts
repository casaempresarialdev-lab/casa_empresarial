'use server'

import { revalidatePath } from 'next/cache'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import type { PedidoItem } from './queries'
import { semAcesso } from '@/lib/auth/acesso'

async function getAuthUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

function parsePedidoFields(formData: FormData) {
  const itensRaw = formData.get('itens') as string
  const itens: PedidoItem[] = itensRaw ? JSON.parse(itensRaw) : []
  const valorTotal = itens.reduce((sum, i) => sum + i.subtotal, 0)

  return {
    fornecedor_id: (formData.get('fornecedor_id') as string) || null,
    data: (formData.get('data') as string) || new Date().toISOString().slice(0, 10),
    data_entrega: (formData.get('data_entrega') as string) || null,
    itens,
    valor_total: valorTotal,
    observacao: (formData.get('observacao') as string) || null,
    numero_nota: (formData.get('numero_nota') as string) || null,
  }
}

// Todo pedido novo nasce aguardando aprovação do financeiro (Etapa 4) — status não é mais escolhido no formulário
export async function createPurchaseOrderAction(companyId: string, formData: FormData) {
  const negado = await semAcesso('operacional.pedidos-compra', companyId)
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const fields = parsePedidoFields(formData)

  const admin = createAdminClient()
  const { data: criado, error } = await admin
    .from('purchase_orders')
    .insert({ company_id: companyId, ...fields, status: 'aguardando_aprovacao', solicitado_por_id: user.id })
    .select('id')
    .single()

  if (error) return { error: error.message }
  revalidatePath('/operacional/pedidos-compra')
  revalidatePath('/financeiro/pagamentos')
  return { success: true, id: criado.id as string }
}

// Editar nunca muda o status — exceto um pedido recusado, que volta a aguardar aprovação ("o status só muda em Pagamentos")
export async function updatePurchaseOrderAction(orderId: string, formData: FormData) {
  const negado = await semAcesso('operacional.pedidos-compra')
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const fields = parsePedidoFields(formData)

  const admin = createAdminClient()
  const { data: atual } = await admin.from('purchase_orders').select('status').eq('id', orderId).single()
  const reabrirAprovacao = atual?.status === 'recusado'

  const { error } = await admin.from('purchase_orders').update({
    ...fields,
    ...(reabrirAprovacao ? { status: 'aguardando_aprovacao', motivo_recusa: null, decidido_por_id: null, decidido_em: null } : {}),
  }).eq('id', orderId)

  if (error) return { error: error.message }
  revalidatePath('/operacional/pedidos-compra')
  revalidatePath(`/operacional/pedidos-compra/${orderId}`)
  revalidatePath('/financeiro/pagamentos')
  return { success: true }
}

// Reativar um pedido cancelado: volta para "Aguardando aprovação" e passa de novo pelo financeiro em Pagamentos
export async function reativarPurchaseOrderAction(orderId: string) {
  const negado = await semAcesso('operacional.pedidos-compra')
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const admin = createAdminClient()
  const { data: order } = await admin.from('purchase_orders').select('status').eq('id', orderId).single()
  if (!order) return { error: 'Pedido não encontrado.' }
  if (order.status !== 'cancelado') return { error: 'Só um pedido cancelado pode ser reativado.' }

  const { error } = await admin.from('purchase_orders').update({
    status: 'aguardando_aprovacao', motivo_recusa: null, decidido_por_id: null, decidido_em: null,
  }).eq('id', orderId)
  if (error) return { error: error.message }

  revalidatePath('/operacional/pedidos-compra')
  revalidatePath(`/operacional/pedidos-compra/${orderId}`)
  revalidatePath('/financeiro/pagamentos')
  return { success: true }
}

// Só usado pelo lado Operacional agora para "recebido" (exige aprovado antes) e "cancelado" — aprovar/recusar é em Pagamentos
export async function updatePurchaseOrderStatusAction(orderId: string, status: string) {
  const negado = await semAcesso('operacional.pedidos-compra')
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const admin = createAdminClient()

  if (status === 'recebido') {
    const { data: order } = await admin
      .from('purchase_orders')
      .select('numero, valor_total, fornecedor_id, data, data_entrega, company_id, itens, status')
      .eq('id', orderId)
      .single()

    if (!order) return { error: 'Pedido não encontrado.' }
    if (order.status !== 'aprovado') return { error: 'Esse pedido precisa ser aprovado em Financeiro → Pagamentos antes de ser recebido.' }

    if (order.valor_total > 0) {
      const dataComp = order.data
      const dataVenc = order.data_entrega ?? order.data

      await admin.from('transactions').insert({
        company_id:      order.company_id,
        tipo:            'pagamento',
        descricao:       `Pedido de Compra #${order.numero}`,
        valor:           order.valor_total,
        data_competencia: dataComp,
        data_vencimento:  dataVenc,
        status:          'pendente',
        contact_id:      order.fornecedor_id,
        recorrente:      'false',
      })
    }

    // Entrada de estoque — só itens vinculados a um produto do catálogo
    const itens = (order.itens ?? []) as PedidoItem[]
    const comProduto = itens.filter(i => i.product_id)
    if (comProduto.length > 0) {
      const { data: produtos } = await admin
        .from('products')
        .select('id, estoque_atual')
        .in('id', comProduto.map(i => i.product_id as string))

      const estoqueMap = new Map((produtos ?? []).map(p => [p.id, p.estoque_atual]))
      for (const item of comProduto) {
        const atual = estoqueMap.get(item.product_id as string)
        if (atual === undefined) continue
        await admin
          .from('products')
          .update({ estoque_atual: atual + item.qtd })
          .eq('id', item.product_id as string)
        await admin.from('stock_movements').insert({
          company_id: order.company_id,
          product_id: item.product_id,
          tipo: 'entrada',
          quantidade: item.qtd,
          origem: 'pedido_compra',
          origem_id: orderId,
          criado_por: user.id,
        })
      }
      revalidatePath('/operacional/produtos')
      revalidatePath('/operacional/estoque')
    }
  }

  if (status === 'cancelado') {
    const { data: order } = await admin.from('purchase_orders').select('status').eq('id', orderId).single()
    if (order?.status === 'recebido') return { error: 'Pedido já recebido não pode ser cancelado.' }
  }

  const { error } = await admin.from('purchase_orders').update({ status }).eq('id', orderId)
  if (error) return { error: error.message }

  revalidatePath('/operacional/pedidos-compra')
  revalidatePath(`/operacional/pedidos-compra/${orderId}`)
  revalidatePath('/financeiro/pagamentos')
  revalidatePath('/financeiro/fluxo-de-caixa')
  return { success: true }
}

export async function deletePurchaseOrderAction(orderId: string) {
  const negado = await semAcesso('operacional.pedidos-compra')
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const admin = createAdminClient()
  const { error } = await admin.from('purchase_orders').delete().eq('id', orderId)

  if (error) return { error: error.message }
  revalidatePath('/operacional/pedidos-compra')
  return { success: true }
}
