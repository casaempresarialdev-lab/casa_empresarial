'use server'

import { revalidatePath } from 'next/cache'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import type { PedidoVendaItem } from './queries'
import { semAcesso } from '@/lib/auth/acesso'

async function getAuthUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

function parsePedidoFields(formData: FormData) {
  const itensRaw = formData.get('itens') as string
  const itens: PedidoVendaItem[] = itensRaw ? JSON.parse(itensRaw) : []
  const descontoRaw = formData.get('desconto') as string
  const desconto = descontoRaw ? parseFloat(descontoRaw.replace(',', '.')) : 0
  const freteRaw = formData.get('frete') as string
  const frete = freteRaw ? parseFloat(freteRaw.replace(',', '.')) : 0
  const parcelasRaw = formData.get('parcelas') as string
  const subtotal = itens.reduce((sum, i) => sum + i.subtotal, 0)
  const valorTotal = parseFloat(Math.max(0, subtotal - desconto + frete).toFixed(2))

  return {
    cliente_id: (formData.get('cliente_id') as string) || null,
    data: (formData.get('data') as string) || new Date().toISOString().slice(0, 10),
    data_entrega: (formData.get('data_entrega') as string) || null,
    status: (formData.get('status') as string) || 'orcamento',
    itens,
    desconto,
    frete: frete || null,
    parcelas: parcelasRaw ? parseInt(parcelasRaw, 10) : null,
    vendedor_id: (formData.get('vendedor_id') as string) || null,
    valor_total: valorTotal,
    forma_pagamento: (formData.get('forma_pagamento') as string) || null,
    observacao: (formData.get('observacao') as string) || null,
    numero_nota: (formData.get('numero_nota') as string) || null,
  }
}

export async function createSaleOrderAction(companyId: string, formData: FormData) {
  const negado = await semAcesso('operacional.pedidos-venda', companyId)
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const fields = parsePedidoFields(formData)
  const admin = createAdminClient()
  const { error } = await admin
    .from('sale_orders')
    .insert({ company_id: companyId, ...fields })

  if (error) return { error: error.message }
  revalidatePath('/operacional/pedidos-venda')
  return { success: true }
}

const GERADO_PELA_OS = 'Este pedido é gerado automaticamente pela Ordem de Serviço. Edite por lá.'

async function bloqueadoPorOS(admin: ReturnType<typeof createAdminClient>, orderId: string) {
  const { data } = await admin.from('sale_orders').select('service_order_id').eq('id', orderId).maybeSingle()
  return !!data?.service_order_id
}

export async function updateSaleOrderAction(orderId: string, formData: FormData) {
  const negado = await semAcesso('operacional.pedidos-venda')
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const admin = createAdminClient()
  if (await bloqueadoPorOS(admin, orderId)) return { error: GERADO_PELA_OS }

  const fields = parsePedidoFields(formData)
  const { error } = await admin.from('sale_orders').update(fields).eq('id', orderId)

  if (error) return { error: error.message }
  revalidatePath('/operacional/pedidos-venda')
  return { success: true }
}

export async function updateSaleOrderStatusAction(orderId: string, status: string) {
  const negado = await semAcesso('operacional.pedidos-venda')
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const admin = createAdminClient()
  if (await bloqueadoPorOS(admin, orderId)) return { error: GERADO_PELA_OS }

  // Ao marcar como entregue → gera lançamento de recebimento no fluxo de caixa + baixa o estoque
  if (status === 'entregue') {
    const { data: order } = await admin
      .from('sale_orders')
      .select('numero, valor_total, cliente_id, data, data_entrega, company_id, itens')
      .eq('id', orderId)
      .single()

    // Baixa de estoque — só itens vinculados a um produto do catálogo. Produto inacabado com ficha
    // técnica (receita + rendimento, da Precificação) baixa os insumos na proporção da receita, em
    // vez do próprio estoque; os demais baixam o próprio estoque, direto. Bloqueia se faltar estoque.
    const itens = (order?.itens ?? []) as PedidoVendaItem[]
    const comProduto = itens.filter(i => i.product_id)
    const idsVendidos = comProduto.map(i => i.product_id as string)

    const deducaoFinal = new Map<string, number>()
    const deducaoInsumo = new Map<string, number>()

    if (idsVendidos.length > 0) {
      const [{ data: vendidos }, { data: receitas }] = await Promise.all([
        admin.from('products').select('id, precificacao_rendimento').in('id', idsVendidos),
        admin.from('pricing_recipe_items').select('product_id, ingrediente_produto_id, quantidade').in('product_id', idsVendidos).eq('ingrediente_tipo', 'produto'),
      ])
      const rendimentoMap = new Map((vendidos ?? []).map((p) => [p.id, p.precificacao_rendimento as number | null]))

      for (const item of comProduto) {
        const pid = item.product_id as string
        const rendimento = rendimentoMap.get(pid)
        const receitaDoProduto = (receitas ?? []).filter((r) => r.product_id === pid)
        if (receitaDoProduto.length > 0 && rendimento && rendimento > 0) {
          for (const r of receitaDoProduto) {
            const porUnidade = (r.quantidade as number) / rendimento
            deducaoInsumo.set(r.ingrediente_produto_id as string, (deducaoInsumo.get(r.ingrediente_produto_id as string) ?? 0) + porUnidade * item.qtd)
          }
        } else {
          deducaoFinal.set(pid, (deducaoFinal.get(pid) ?? 0) + item.qtd)
        }
      }
    }

    const deducaoTotal = new Map<string, number>()
    for (const [id, q] of deducaoFinal) deducaoTotal.set(id, (deducaoTotal.get(id) ?? 0) + q)
    for (const [id, q] of deducaoInsumo) deducaoTotal.set(id, (deducaoTotal.get(id) ?? 0) + q)

    const estoqueMap = new Map<string, number>()
    if (deducaoTotal.size > 0) {
      const { data: produtos } = await admin.from('products').select('id, nome, estoque_atual').in('id', [...deducaoTotal.keys()])
      for (const p of produtos ?? []) {
        estoqueMap.set(p.id, p.estoque_atual)
        const precisa = deducaoTotal.get(p.id) ?? 0
        if (precisa > p.estoque_atual) return { error: `Estoque insuficiente de "${p.nome}" (disponível: ${p.estoque_atual}, necessário: ${precisa}).` }
      }
    }

    if (order && order.valor_total > 0) {
      const dataComp = order.data
      const dataVenc = order.data_entrega ?? order.data

      await admin.from('transactions').insert({
        company_id:       order.company_id,
        tipo:             'recebimento',
        descricao:        `Pedido de Venda #${order.numero}`,
        valor:            order.valor_total,
        data_competencia: dataComp,
        data_vencimento:  dataVenc,
        status:           'pendente',
        contact_id:       order.cliente_id,
        recorrente:       'false',
      })
    }

    for (const [productId, qtd] of deducaoTotal) {
      const atual = estoqueMap.get(productId)
      if (atual === undefined) continue
      await admin
        .from('products')
        .update({ estoque_atual: atual - qtd })
        .eq('id', productId)
      await admin.from('stock_movements').insert({
        company_id: order!.company_id,
        product_id: productId,
        tipo: 'saida',
        quantidade: qtd,
        origem: 'pedido_venda',
        origem_id: orderId,
        criado_por: user.id,
      })
    }
    if (deducaoTotal.size > 0) { revalidatePath('/operacional/produtos'); revalidatePath('/operacional/estoque') }
  }

  const { error } = await admin.from('sale_orders').update({ status }).eq('id', orderId)
  if (error) return { error: error.message }

  revalidatePath('/operacional/pedidos-venda')
  revalidatePath('/financeiro/fluxo-de-caixa')
  return { success: true }
}

export async function deleteSaleOrderAction(orderId: string) {
  const negado = await semAcesso('operacional.pedidos-venda')
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const admin = createAdminClient()
  if (await bloqueadoPorOS(admin, orderId)) return { error: 'Este pedido é gerado pela Ordem de Serviço. Exclua (ou cancele) a ordem para removê-lo.' }

  const { error } = await admin.from('sale_orders').delete().eq('id', orderId)

  if (error) return { error: error.message }
  revalidatePath('/operacional/pedidos-venda')
  return { success: true }
}
