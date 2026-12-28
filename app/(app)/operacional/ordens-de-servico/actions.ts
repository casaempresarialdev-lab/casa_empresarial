'use server'

import { revalidatePath } from 'next/cache'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import type { OrdemServicoItem, ServiceOrder } from './queries'
import { getEtapasOrdensServico, getServiceOrder } from './queries'
import { indiceEtapa, isPersonalizada, primeiraEtapa, proximaEtapa, ETAPA_AGENDAR, ETAPA_EXECUCAO, ETAPA_FINAL, type Etapa } from './etapas'
import { semAcesso } from '@/lib/auth/acesso'
import type { PedidoVendaItem } from '../pedidos-venda/queries'
import { sendEmail, motivoNaoEnviado } from '@/lib/email'
import { getEmailBranding, layoutEmail, escapeHtml } from '@/lib/email-template'

async function getAuthUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

export type MaterialInput = { product_id: string; quantidade: number }

function parseOrdemFields(formData: FormData) {
  const itensRaw = formData.get('itens') as string
  const itens: OrdemServicoItem[] = itensRaw ? JSON.parse(itensRaw) : []
  const valorTotal = itens.reduce((sum, i) => sum + i.valor, 0)

  return {
    cliente_id: (formData.get('cliente_id') as string) || null,
    data: (formData.get('data') as string) || new Date().toISOString().slice(0, 10),
    itens,
    valor_total: valorTotal,
    forma_pagamento: (formData.get('forma_pagamento') as string) || null,
    observacao: (formData.get('observacao') as string) || null,
    local: (formData.get('local') as string)?.trim() || null,
    funcionario_id: (formData.get('funcionario_id') as string) || null,
    prioridade: (formData.get('prioridade') as string) || 'media',
    autorizacao: (formData.get('autorizacao') as string) || 'nao_necessaria',
    custo_estimado: formData.get('custo_estimado') ? parseFloat(formData.get('custo_estimado') as string) : null,
    conclusao_esperada: (formData.get('conclusao_esperada') as string) || null,
  }
}

function parseMateriais(formData: FormData): MaterialInput[] {
  const raw = formData.get('materiais') as string
  return raw ? JSON.parse(raw) : []
}

async function salvarMateriais(admin: ReturnType<typeof createAdminClient>, companyId: string, orderId: string, materiais: MaterialInput[]) {
  await admin.from('service_order_materiais').delete().eq('service_order_id', orderId)
  if (materiais.length === 0) return null
  const { error } = await admin.from('service_order_materiais').insert(
    materiais.map((m) => ({ company_id: companyId, service_order_id: orderId, product_id: m.product_id, quantidade: m.quantidade }))
  )
  return error
}

/** Status do Pedido de Venda vinculado, a partir da etapa da OS (ver sincronização abaixo) */
function statusVendaDaOS(order: ServiceOrder, etapas: Etapa[]): string {
  if (order.cancelada) return 'cancelado'
  if (order.autorizacao === 'recusada') return 'recusado'
  if (order.etapa === ETAPA_FINAL) return 'entregue'
  const i = indiceEtapa(etapas, order.etapa)
  if (i >= indiceEtapa(etapas, ETAPA_EXECUCAO)) return 'em_producao'
  if (i >= indiceEtapa(etapas, ETAPA_AGENDAR)) return 'confirmado'
  return 'orcamento'
}

/**
 * Toda OS sincroniza um Pedido de Venda vinculado (modelo do Rodrigo): a receita do serviço aparece
 * junto com as vendas de produto. O pedido vinculado é gerado e atualizado só por aqui — em Pedidos
 * de Venda ele é somente leitura (actions.ts de lá recusa editar/excluir um pedido com service_order_id).
 */
async function syncPedidoVenda(companyId: string, orderId: string) {
  const admin = createAdminClient()
  const order = await getServiceOrder(orderId, companyId)
  if (!order) return
  const etapas = await getEtapasOrdensServico(companyId)

  const itens: PedidoVendaItem[] = order.itens.map((it) => ({ product_id: null, nome: it.descricao, qtd: 1, preco_unitario: it.valor, subtotal: it.valor }))

  await admin.from('sale_orders').upsert({
    company_id:     companyId,
    service_order_id: order.id,
    cliente_id:     order.cliente_id,
    data:           order.data,
    data_entrega:   order.conclusao_esperada,
    status:         statusVendaDaOS(order, etapas),
    itens,
    desconto:       0,
    frete:          null,
    parcelas:       null,
    vendedor_id:    order.funcionario_id,
    valor_total:    order.valor_total,
    forma_pagamento: order.forma_pagamento,
    numero_nota:    null,
    observacao:     `Gerado automaticamente pela Ordem de Serviço #${order.numero}.`,
  }, { onConflict: 'service_order_id' })

  revalidatePath('/operacional/pedidos-venda')
}

export async function createServiceOrderAction(companyId: string, formData: FormData) {
  const negado = await semAcesso('operacional.ordens-de-servico', companyId)
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const admin = createAdminClient()
  const etapas = await getEtapasOrdensServico(companyId)
  const fields = parseOrdemFields(formData)
  const materiais = parseMateriais(formData)

  const { data: order, error } = await admin
    .from('service_orders')
    .insert({ company_id: companyId, etapa: primeiraEtapa(etapas), ...fields })
    .select('id')
    .single()
  if (error) return { error: error.message }

  const materiaisErr = await salvarMateriais(admin, companyId, order.id, materiais)
  if (materiaisErr) return { error: materiaisErr.message }

  await syncPedidoVenda(companyId, order.id)
  revalidatePath('/operacional/ordens-de-servico')
  return { success: true, id: order.id as string }
}

export async function updateServiceOrderAction(orderId: string, companyId: string, formData: FormData) {
  const negado = await semAcesso('operacional.ordens-de-servico', companyId)
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const fields = parseOrdemFields(formData)
  const materiais = parseMateriais(formData)

  const admin = createAdminClient()
  const { error } = await admin.from('service_orders').update(fields).eq('id', orderId).eq('company_id', companyId)
  if (error) return { error: error.message }

  const materiaisErr = await salvarMateriais(admin, companyId, orderId, materiais)
  if (materiaisErr) return { error: materiaisErr.message }

  await syncPedidoVenda(companyId, orderId)
  revalidatePath('/operacional/ordens-de-servico')
  return { success: true }
}

type OrdemParaEtapa = { id: string; numero: number; valor_total: number; cliente_id: string | null; data: string; company_id: string }

// Único lugar onde a etapa de trabalho muda de fato. Ao chegar na etapa final, grava a data real
// e lança o recebimento. Se sair dela (voltando), a data some — a transação já lançada não é desfeita.
async function aplicarEtapa(admin: ReturnType<typeof createAdminClient>, order: OrdemParaEtapa, novaEtapa: string) {
  const update: Record<string, unknown> = { etapa: novaEtapa }

  if (novaEtapa === ETAPA_FINAL) {
    update.conclusao_real = new Date().toISOString().slice(0, 10)
    if (order.valor_total > 0) {
      await admin.from('transactions').insert({
        company_id:       order.company_id,
        tipo:             'recebimento',
        descricao:        `Ordem de Serviço #${order.numero}`,
        valor:            order.valor_total,
        data_competencia: order.data,
        data_vencimento:  order.data,
        status:           'pendente',
        contact_id:       order.cliente_id,
        recorrente:       'false',
      })
    }
  } else {
    update.conclusao_real = null
  }

  const { error } = await admin.from('service_orders').update(update).eq('id', order.id)
  if (error) return { error: error.message }

  await syncPedidoVenda(order.company_id, order.id)
  revalidatePath('/operacional/ordens-de-servico')
  revalidatePath('/financeiro/fluxo-de-caixa')
  return { success: true }
}

/**
 * Move o cartão no quadro (arrastar ou botões de mover). Para trás, sempre: o card muda de etapa
 * direto. Para a frente, cada etapa padrão tem a própria ação (abaixo), que resolve o que falta e
 * avança sozinha — esta aqui recusa, pedindo para abrir a ficha da ordem.
 */
export async function moverEtapaAction(orderId: string, companyId: string, novaEtapa: string) {
  const negado = await semAcesso('operacional.ordens-de-servico', companyId)
  if (negado) return negado

  const etapas = await getEtapasOrdensServico(companyId)
  if (!etapas.find((e) => e.key === novaEtapa)?.ativo) return { error: 'Esta etapa está inativa nas configurações.' }

  const order = await getServiceOrder(orderId, companyId)
  if (!order) return { error: 'Ordem não encontrada.' }

  const avancando = indiceEtapa(etapas, novaEtapa) > indiceEtapa(etapas, order.etapa)
  if (avancando && !isPersonalizada(novaEtapa)) return { error: 'Abra a ficha da ordem para avançar esta etapa.' }

  const admin = createAdminClient()
  return aplicarEtapa(admin, order, novaEtapa)
}

/** Etapa "Proposta" resolvida: emite (ou reemite) e segue para a próxima etapa ativa */
export async function emitirPropostaAction(orderId: string, companyId: string, proposalTemplateId?: string | null) {
  const negado = await semAcesso('operacional.ordens-de-servico', companyId)
  if (negado) return negado

  const order = await getServiceOrder(orderId, companyId)
  if (!order) return { error: 'Ordem não encontrada.' }

  const admin = createAdminClient()
  const { error } = await admin.from('service_orders')
    .update({ proposta_emitida_em: new Date().toISOString(), proposal_template_id: proposalTemplateId ?? null })
    .eq('id', orderId)
  if (error) return { error: error.message }

  const etapas = await getEtapasOrdensServico(companyId)
  const r = await aplicarEtapa(admin, order, proximaEtapa(etapas, order.etapa))
  revalidatePath(`/operacional/ordens-de-servico/${orderId}`)
  return r
}

/** Envia o link público da proposta (modelo escolhido ou padrão) por e-mail para o cliente */
export async function enviarPropostaEmailAction(orderId: string, companyId: string) {
  const negado = await semAcesso('operacional.ordens-de-servico', companyId)
  if (negado) return negado

  const order = await getServiceOrder(orderId, companyId)
  if (!order) return { error: 'Ordem não encontrada.' }
  if (!order.proposta_token) return { error: 'Link da proposta indisponível.' }
  const emailCliente = order.cliente?.email
  if (!emailCliente) return { error: 'O cliente não tem e-mail cadastrado.' }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
  const link = `${baseUrl}/proposta/${order.proposta_token}`
  const numOS = `#${String(order.numero).padStart(3, '0')}`
  const nomeCliente = order.cliente?.nome ?? ''

  const branding = await getEmailBranding(companyId)
  const r = await sendEmail({
    to: emailCliente,
    subject: `Proposta de serviço ${numOS}`,
    text: `Olá, ${nomeCliente}.\n\nSegue a proposta de serviço ${numOS}: ${link}`,
    html: layoutEmail({
      branding,
      previa: `Proposta de serviço ${numOS}`,
      titulo: `Proposta de serviço ${numOS}`,
      blocos: [
        { tipo: 'texto', html: `Olá, ${escapeHtml(nomeCliente)}.` },
        { tipo: 'texto', html: 'Segue a proposta de serviço para sua avaliação.' },
        { tipo: 'botao', texto: 'Ver proposta', url: link },
      ],
    }),
  })
  if (r.status !== 'enviado') return { error: motivoNaoEnviado(r) }
  return { success: true }
}

/** Etapa "Aprovação do cliente": autorizada segue para a próxima; recusada só grava a decisão */
export async function aprovarClienteAction(orderId: string, companyId: string, decisao: 'autorizada' | 'recusada') {
  const negado = await semAcesso('operacional.ordens-de-servico', companyId)
  if (negado) return negado

  const order = await getServiceOrder(orderId, companyId)
  if (!order) return { error: 'Ordem não encontrada.' }

  const admin = createAdminClient()
  const { error } = await admin.from('service_orders').update({ autorizacao: decisao }).eq('id', orderId)
  if (error) return { error: error.message }

  revalidatePath(`/operacional/ordens-de-servico/${orderId}`)
  if (decisao !== 'autorizada') {
    await syncPedidoVenda(companyId, orderId)
    revalidatePath('/operacional/ordens-de-servico')
    return { success: true }
  }

  const etapas = await getEtapasOrdensServico(companyId)
  return aplicarEtapa(admin, order, proximaEtapa(etapas, order.etapa))
}

/** Etapa "Execução": botão manual — não há outro sinal objetivo de que o serviço terminou */
export async function concluirExecucaoAction(orderId: string, companyId: string) {
  const negado = await semAcesso('operacional.ordens-de-servico', companyId)
  if (negado) return negado

  const order = await getServiceOrder(orderId, companyId)
  if (!order) return { error: 'Ordem não encontrada.' }

  const admin = createAdminClient()
  const { error } = await admin.from('service_orders').update({ execucao_concluida_em: new Date().toISOString() }).eq('id', orderId)
  if (error) return { error: error.message }

  const etapas = await getEtapasOrdensServico(companyId)
  const r = await aplicarEtapa(admin, order, proximaEtapa(etapas, order.etapa))
  revalidatePath(`/operacional/ordens-de-servico/${orderId}`)
  return r
}

/** Etapa personalizada (controle interno, sem integração): só a anotação e o avanço */
export async function avancarEtapaPersonalizadaAction(orderId: string, companyId: string, anotacao?: string) {
  const negado = await semAcesso('operacional.ordens-de-servico', companyId)
  if (negado) return negado

  const order = await getServiceOrder(orderId, companyId)
  if (!order) return { error: 'Ordem não encontrada.' }

  const admin = createAdminClient()
  const observacao = anotacao?.trim() ? `${order.observacao ? `${order.observacao}\n\n` : ''}${anotacao.trim()}` : order.observacao
  if (observacao !== order.observacao) await admin.from('service_orders').update({ observacao }).eq('id', orderId)

  const etapas = await getEtapasOrdensServico(companyId)
  const r = await aplicarEtapa(admin, order, proximaEtapa(etapas, order.etapa))
  revalidatePath(`/operacional/ordens-de-servico/${orderId}`)
  return r
}

export async function cancelarOrdemAction(orderId: string, companyId: string) {
  const negado = await semAcesso('operacional.ordens-de-servico', companyId)
  if (negado) return negado

  const admin = createAdminClient()
  const { error } = await admin.from('service_orders').update({ cancelada: true }).eq('id', orderId).eq('company_id', companyId)
  if (error) return { error: error.message }

  await syncPedidoVenda(companyId, orderId)
  revalidatePath('/operacional/ordens-de-servico')
  return { success: true }
}

export async function reativarOrdemAction(orderId: string, companyId: string) {
  const negado = await semAcesso('operacional.ordens-de-servico', companyId)
  if (negado) return negado

  const admin = createAdminClient()
  const { error } = await admin.from('service_orders').update({ cancelada: false }).eq('id', orderId).eq('company_id', companyId)
  if (error) return { error: error.message }

  await syncPedidoVenda(companyId, orderId)
  revalidatePath('/operacional/ordens-de-servico')
  return { success: true }
}

/** Agenda (ou reagenda) o serviço. Na etapa "Agendar", agendar resolve e avança sozinho. */
export async function agendarServicoAction(orderId: string, companyId: string, agendamentoISO: string) {
  const negado = await semAcesso('operacional.ordens-de-servico', companyId)
  if (negado) return negado

  const order = await getServiceOrder(orderId, companyId)
  if (!order) return { error: 'Ordem não encontrada.' }

  const admin = createAdminClient()
  const { error } = await admin.from('service_orders').update({ agendamento_em: agendamentoISO }).eq('id', orderId).eq('company_id', companyId)
  if (error) return { error: error.message }

  revalidatePath(`/operacional/ordens-de-servico/${orderId}`)
  if (order.etapa !== ETAPA_AGENDAR) { revalidatePath('/operacional/ordens-de-servico'); return { success: true } }

  const etapas = await getEtapasOrdensServico(companyId)
  return aplicarEtapa(admin, order, proximaEtapa(etapas, order.etapa))
}

export async function deleteServiceOrderAction(orderId: string, companyId: string) {
  const negado = await semAcesso('operacional.ordens-de-servico', companyId)
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const admin = createAdminClient()
  const { error } = await admin.from('service_orders').delete().eq('id', orderId).eq('company_id', companyId)

  if (error) return { error: error.message }
  // O Pedido de Venda vinculado (se houver) some junto, por ON DELETE CASCADE
  revalidatePath('/operacional/ordens-de-servico')
  revalidatePath('/operacional/pedidos-venda')
  return { success: true }
}
