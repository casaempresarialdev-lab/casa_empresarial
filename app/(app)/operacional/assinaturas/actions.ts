'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/server'
import { semAcesso } from '@/lib/auth/acesso'

function parseSubscriptionItemFields(formData: FormData) {
  const origem = formData.get('origem') as string
  const produto_id = (formData.get('produto_id') as string) || null
  const nome = (formData.get('nome') as string)?.trim()
  const descricao = (formData.get('descricao') as string)?.trim() || null
  const categoria = (formData.get('categoria') as string)?.trim() || null
  const valorRaw = formData.get('valor_mensal') as string
  const diaRaw = formData.get('dia_vencimento') as string
  const unidade_label = ((formData.get('unidade_label') as string)?.trim() || 'unidade')
  const quantidadeRaw = formData.get('quantidade_unidades') as string

  if (origem !== 'novo' && origem !== 'vinculado') return { error: 'Selecione a origem do item.' }
  if (origem === 'vinculado' && !produto_id) return { error: 'Selecione o produto ou serviço vinculado.' }
  if (!nome) return { error: 'Informe o nome do item.' }
  const valor_mensal = parseFloat(valorRaw)
  if (isNaN(valor_mensal) || valor_mensal <= 0) return { error: 'Informe um valor mensal válido.' }
  const dia_vencimento = parseInt(diaRaw, 10)
  if (!dia_vencimento || dia_vencimento < 1 || dia_vencimento > 28) return { error: 'Informe um dia de vencimento entre 1 e 28.' }
  const quantidade_unidades = quantidadeRaw ? parseInt(quantidadeRaw, 10) : null
  if (quantidade_unidades !== null && (!quantidade_unidades || quantidade_unidades <= 0)) {
    return { error: 'Quantidade de unidades deve ser maior que zero, ou deixe em branco para ilimitado.' }
  }

  return {
    fields: {
      origem,
      produto_id: origem === 'vinculado' ? produto_id : null,
      nome,
      descricao,
      categoria,
      valor_mensal,
      dia_vencimento,
      unidade_label,
      quantidade_unidades,
    },
  }
}

export async function createSubscriptionItemAction(companyId: string, formData: FormData) {
  const negado = await semAcesso('operacional.assinaturas', companyId)
  if (negado) return negado

  const parsed = parseSubscriptionItemFields(formData)
  if ('error' in parsed) return parsed

  const admin = createAdminClient()
  const { error } = await admin.from('subscription_items').insert({ company_id: companyId, ...parsed.fields })
  if (error) return { error: error.message }

  revalidatePath('/operacional/assinaturas')
  return { success: true }
}

export async function updateSubscriptionItemAction(companyId: string, id: string, formData: FormData) {
  const negado = await semAcesso('operacional.assinaturas', companyId)
  if (negado) return negado

  const parsed = parseSubscriptionItemFields(formData)
  if ('error' in parsed) return parsed

  const admin = createAdminClient()
  const { error } = await admin.from('subscription_items').update(parsed.fields).eq('id', id).eq('company_id', companyId)
  if (error) return { error: error.message }

  revalidatePath('/operacional/assinaturas')
  return { success: true }
}

// "Cancelar" o item deixa ele inativo (igual aos demais cadastros) — some das escolhas
// novas, assinaturas existentes continuam.
export async function inativarSubscriptionItemAction(companyId: string, id: string) {
  const negado = await semAcesso('operacional.assinaturas', companyId)
  if (negado) return negado

  const admin = createAdminClient()
  const { error } = await admin.from('subscription_items').update({ ativo: false }).eq('id', id).eq('company_id', companyId)
  if (error) return { error: error.message }

  revalidatePath('/operacional/assinaturas')
  return { success: true }
}

export async function reativarSubscriptionItemAction(companyId: string, id: string) {
  const negado = await semAcesso('operacional.assinaturas', companyId)
  if (negado) return negado

  const admin = createAdminClient()
  const { error } = await admin.from('subscription_items').update({ ativo: true }).eq('id', id).eq('company_id', companyId)
  if (error) return { error: error.message }

  revalidatePath('/operacional/assinaturas')
  return { success: true }
}

function parseSubscriptionFields(formData: FormData) {
  const contact_id = formData.get('contact_id') as string
  const subscription_item_id = formData.get('subscription_item_id') as string
  const identificador = (formData.get('identificador') as string)?.trim() || null
  const valorRaw = formData.get('valor_mensal') as string
  const diaRaw = formData.get('dia_vencimento') as string

  if (!contact_id) return { error: 'Selecione o cliente.' }
  if (!subscription_item_id) return { error: 'Selecione o item de assinatura.' }
  const valor_mensal = parseFloat(valorRaw)
  if (isNaN(valor_mensal) || valor_mensal <= 0) return { error: 'Informe um valor mensal válido.' }
  const dia_vencimento = parseInt(diaRaw, 10)
  if (!dia_vencimento || dia_vencimento < 1 || dia_vencimento > 28) return { error: 'Informe um dia de vencimento entre 1 e 28.' }

  return { fields: { contact_id, subscription_item_id, identificador, valor_mensal, dia_vencimento } }
}

export async function createSubscriptionAction(companyId: string, formData: FormData) {
  const negado = await semAcesso('operacional.assinaturas', companyId)
  if (negado) return negado

  const parsed = parseSubscriptionFields(formData)
  if ('error' in parsed) return parsed

  const admin = createAdminClient()
  const { error } = await admin.from('subscriptions').insert({ company_id: companyId, situacao: 'ativa', ...parsed.fields })
  if (error) return { error: error.message }

  revalidatePath('/operacional/assinaturas')
  return { success: true }
}

export async function updateSubscriptionAction(companyId: string, id: string, formData: FormData) {
  const negado = await semAcesso('operacional.assinaturas', companyId)
  if (negado) return negado

  const parsed = parseSubscriptionFields(formData)
  if ('error' in parsed) return parsed

  const admin = createAdminClient()
  const { error } = await admin.from('subscriptions').update(parsed.fields).eq('id', id).eq('company_id', companyId)
  if (error) return { error: error.message }

  revalidatePath('/operacional/assinaturas')
  return { success: true }
}

export async function pausarSubscriptionAction(companyId: string, id: string) {
  const negado = await semAcesso('operacional.assinaturas', companyId)
  if (negado) return negado

  const admin = createAdminClient()
  const { error } = await admin.from('subscriptions').update({ situacao: 'pausada' }).eq('id', id).eq('company_id', companyId)
  if (error) return { error: error.message }

  revalidatePath('/operacional/assinaturas')
  return { success: true }
}

// Cancelar libera a vaga/unidade de forma permanente (diferente de pausar) — reativação
// posterior só é permitida se o item ainda tiver vaga livre.
export async function cancelarSubscriptionAction(companyId: string, id: string) {
  const negado = await semAcesso('operacional.assinaturas', companyId)
  if (negado) return negado

  const admin = createAdminClient()
  const { error } = await admin.from('subscriptions').update({ situacao: 'cancelada' }).eq('id', id).eq('company_id', companyId)
  if (error) return { error: error.message }

  revalidatePath('/operacional/assinaturas')
  return { success: true }
}

export async function reativarSubscriptionAction(companyId: string, id: string) {
  const negado = await semAcesso('operacional.assinaturas', companyId)
  if (negado) return negado

  const admin = createAdminClient()

  const { data: assinatura } = await admin
    .from('subscriptions')
    .select('subscription_item_id')
    .eq('id', id).eq('company_id', companyId)
    .single()
  if (!assinatura) return { error: 'Assinatura não encontrada.' }

  const { data: item } = await admin
    .from('subscription_items')
    .select('quantidade_unidades')
    .eq('id', assinatura.subscription_item_id)
    .single()

  if (item?.quantidade_unidades != null) {
    const { count } = await admin
      .from('subscriptions')
      .select('id', { count: 'exact', head: true })
      .eq('subscription_item_id', assinatura.subscription_item_id)
      .in('situacao', ['ativa', 'inadimplente'])
      .neq('id', id)
    if ((count ?? 0) >= item.quantidade_unidades) {
      return { error: 'Não há vagas disponíveis para reativar esta assinatura.' }
    }
  }

  const { error } = await admin.from('subscriptions').update({ situacao: 'ativa' }).eq('id', id).eq('company_id', companyId)
  if (error) return { error: error.message }

  revalidatePath('/operacional/assinaturas')
  return { success: true }
}
