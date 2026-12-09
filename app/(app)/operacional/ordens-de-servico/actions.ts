'use server'

import { revalidatePath } from 'next/cache'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import type { OrdemServicoItem } from './queries'
import { semAcesso } from '@/lib/auth/acesso'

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

export async function createServiceOrderAction(companyId: string, formData: FormData) {
  const negado = await semAcesso('operacional.ordens-de-servico', companyId)
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const admin = createAdminClient()

  const { data: primeiraEtapa } = await admin
    .from('service_order_stages')
    .select('id')
    .eq('company_id', companyId)
    .order('ordem', { ascending: true })
    .limit(1)
    .single()
  if (!primeiraEtapa) return { error: 'Nenhuma coluna configurada no quadro.' }

  const fields = parseOrdemFields(formData)
  const materiais = parseMateriais(formData)

  const { data: order, error } = await admin
    .from('service_orders')
    .insert({ company_id: companyId, stage_id: primeiraEtapa.id, ...fields })
    .select('id')
    .single()
  if (error) return { error: error.message }

  const materiaisErr = await salvarMateriais(admin, companyId, order.id, materiais)
  if (materiaisErr) return { error: materiaisErr.message }

  revalidatePath('/operacional/ordens-de-servico')
  return { success: true }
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

  revalidatePath('/operacional/ordens-de-servico')
  return { success: true }
}

// Único lugar onde a etapa de trabalho muda (drag no quadro, ou os botões de mover). Ao chegar
// numa etapa marcada como "é a conclusão", grava a data real e lança o recebimento. Se voltar,
// a data some — a transação já lançada não é desfeita.
export async function moverEtapaAction(orderId: string, companyId: string, novaEtapaId: string) {
  const negado = await semAcesso('operacional.ordens-de-servico', companyId)
  if (negado) return negado

  const admin = createAdminClient()

  const { data: order } = await admin
    .from('service_orders')
    .select('numero, valor_total, cliente_id, data, company_id, stage_id')
    .eq('id', orderId)
    .eq('company_id', companyId)
    .single()
  if (!order) return { error: 'Ordem não encontrada.' }

  const { data: novaEtapa } = await admin.from('service_order_stages').select('is_conclusao').eq('id', novaEtapaId).single()
  if (!novaEtapa) return { error: 'Coluna não encontrada.' }

  const update: Record<string, unknown> = { stage_id: novaEtapaId }

  if (novaEtapa.is_conclusao) {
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

  const { error } = await admin.from('service_orders').update(update).eq('id', orderId)
  if (error) return { error: error.message }

  revalidatePath('/operacional/ordens-de-servico')
  revalidatePath('/financeiro/fluxo-de-caixa')
  return { success: true }
}

export async function cancelarOrdemAction(orderId: string, companyId: string) {
  const negado = await semAcesso('operacional.ordens-de-servico', companyId)
  if (negado) return negado

  const admin = createAdminClient()
  const { error } = await admin.from('service_orders').update({ cancelada: true }).eq('id', orderId).eq('company_id', companyId)
  if (error) return { error: error.message }

  revalidatePath('/operacional/ordens-de-servico')
  return { success: true }
}

export async function reativarOrdemAction(orderId: string, companyId: string) {
  const negado = await semAcesso('operacional.ordens-de-servico', companyId)
  if (negado) return negado

  const admin = createAdminClient()
  const { error } = await admin.from('service_orders').update({ cancelada: false }).eq('id', orderId).eq('company_id', companyId)
  if (error) return { error: error.message }

  revalidatePath('/operacional/ordens-de-servico')
  return { success: true }
}

export async function agendarServicoAction(orderId: string, companyId: string, agendamentoISO: string) {
  const negado = await semAcesso('operacional.ordens-de-servico', companyId)
  if (negado) return negado

  const admin = createAdminClient()
  const { error } = await admin.from('service_orders').update({ agendamento_em: agendamentoISO }).eq('id', orderId).eq('company_id', companyId)
  if (error) return { error: error.message }

  revalidatePath('/operacional/ordens-de-servico')
  return { success: true }
}

export async function deleteServiceOrderAction(orderId: string, companyId: string) {
  const negado = await semAcesso('operacional.ordens-de-servico', companyId)
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const admin = createAdminClient()
  const { error } = await admin.from('service_orders').delete().eq('id', orderId).eq('company_id', companyId)

  if (error) return { error: error.message }
  revalidatePath('/operacional/ordens-de-servico')
  return { success: true }
}

export type ColunaInput = { id?: string; nome: string; ordem: number; is_conclusao: boolean }

// Recebe o estado completo desejado do quadro e aplica a diferença: atualiza as existentes,
// cria as novas (sem id) e apaga as que saíram da lista (só permitido se não têm ordens).
export async function salvarColunasAction(companyId: string, colunas: ColunaInput[], removidas: string[]) {
  const negado = await semAcesso('operacional.ordens-de-servico', companyId)
  if (negado) return negado

  if (colunas.length === 0) return { error: 'O quadro precisa ter pelo menos uma coluna.' }
  if (colunas.filter((c) => c.is_conclusao).length > 1) return { error: 'Só uma coluna pode ser a etapa de conclusão.' }

  const admin = createAdminClient()

  if (removidas.length > 0) {
    const { data: comOrdens } = await admin.from('service_orders').select('stage_id').in('stage_id', removidas)
    if (comOrdens && comOrdens.length > 0) return { error: 'Não é possível excluir uma coluna que tem ordens. Mova-as antes.' }
    const { error: delErr } = await admin.from('service_order_stages').delete().in('id', removidas).eq('company_id', companyId)
    if (delErr) return { error: delErr.message }
  }

  for (const coluna of colunas) {
    if (coluna.id) {
      const { error } = await admin
        .from('service_order_stages')
        .update({ nome: coluna.nome, ordem: coluna.ordem, is_conclusao: coluna.is_conclusao })
        .eq('id', coluna.id)
        .eq('company_id', companyId)
      if (error) return { error: error.message }
    } else {
      const { error } = await admin
        .from('service_order_stages')
        .insert({ company_id: companyId, nome: coluna.nome, ordem: coluna.ordem, is_conclusao: coluna.is_conclusao })
      if (error) return { error: error.message }
    }
  }

  revalidatePath('/operacional/ordens-de-servico')
  return { success: true }
}
