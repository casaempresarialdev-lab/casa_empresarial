'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/server'
import { semAcesso } from '@/lib/auth/acesso'
import type { EtapaLead } from '@/lib/crm/types'

function parseLeadFields(formData: FormData) {
  return {
    nome: formData.get('nome') as string,
    telefone: (formData.get('telefone') as string) || null,
    email: (formData.get('email') as string) || null,
    empresa: (formData.get('empresa') as string) || null,
    origem: (formData.get('origem') as string) || null,
    campanha: (formData.get('campanha') as string) || null,
    responsavel_id: (formData.get('responsavel_id') as string) || null,
    valor_estimado: formData.get('valor_estimado') ? Number(formData.get('valor_estimado')) : null,
    observacoes: (formData.get('observacoes') as string) || null,
  }
}

export async function criarLeadAction(companyId: string, formData: FormData) {
  const negado = await semAcesso('marketing.crm', companyId)
  if (negado) return negado

  const fields = parseLeadFields(formData)
  if (!fields.nome?.trim()) return { error: 'Nome é obrigatório.' }

  const admin = createAdminClient()
  const { error } = await admin.from('crm_leads').insert({ company_id: companyId, ...fields })
  if (error) return { error: error.message }

  revalidatePath('/marketing/crm')
  return { success: true }
}

export async function atualizarLeadAction(leadId: string, companyId: string, formData: FormData) {
  const negado = await semAcesso('marketing.crm', companyId)
  if (negado) return negado

  const fields = parseLeadFields(formData)
  if (!fields.nome?.trim()) return { error: 'Nome é obrigatório.' }

  const admin = createAdminClient()
  const { error } = await admin.from('crm_leads').update(fields).eq('id', leadId).eq('company_id', companyId)
  if (error) return { error: error.message }

  revalidatePath('/marketing/crm')
  return { success: true }
}

export async function excluirLeadAction(leadId: string, companyId: string) {
  const negado = await semAcesso('marketing.crm', companyId)
  if (negado) return negado

  const admin = createAdminClient()
  const { error } = await admin.from('crm_leads').delete().eq('id', leadId).eq('company_id', companyId)
  if (error) return { error: error.message }

  revalidatePath('/marketing/crm')
  return { success: true }
}

/**
 * Move o lead de etapa (drag no Kanban ou botão). Chegando em "Proposta aprovada", converte em
 * Contato automaticamente (se ainda não convertido) e o lead sai do funil como "Convertido" —
 * regra vinda do raio-x do Rodrigo, não uma decisão tomada aqui.
 */
export async function moverEtapaAction(leadId: string, companyId: string, novaEtapa: EtapaLead) {
  const negado = await semAcesso('marketing.crm', companyId)
  if (negado) return negado

  const admin = createAdminClient()
  const { data: lead } = await admin.from('crm_leads').select('*').eq('id', leadId).eq('company_id', companyId).maybeSingle()
  if (!lead) return { error: 'Lead não encontrado.' }

  if (novaEtapa === 'proposta_aprovada' && !lead.contact_id) {
    const { data: contato, error: errC } = await admin
      .from('contacts')
      .insert({
        company_id: companyId,
        nome: lead.nome,
        tipo: 'PF',
        papel: 'cliente',
        email: lead.email,
        telefone: lead.telefone,
        observacao: `Convertido do CRM — lead "${lead.nome}"${lead.origem ? ` (origem: ${lead.origem})` : ''}.`,
      })
      .select('id')
      .single()
    if (errC || !contato) return { error: `Não foi possível converter em contato: ${errC?.message ?? 'erro desconhecido'}` }

    const { error } = await admin.from('crm_leads').update({ etapa: 'convertido', contact_id: contato.id }).eq('id', leadId)
    if (error) return { error: error.message }
    revalidatePath('/marketing/crm')
    return { success: true, convertido: true, contactId: contato.id as string }
  }

  const { error } = await admin.from('crm_leads').update({ etapa: novaEtapa }).eq('id', leadId).eq('company_id', companyId)
  if (error) return { error: error.message }
  revalidatePath('/marketing/crm')
  return { success: true }
}

export async function marcarNaoConfirmadoAction(leadId: string, companyId: string, motivo: string) {
  const negado = await semAcesso('marketing.crm', companyId)
  if (negado) return negado
  if (!motivo.trim()) return { error: 'Informe o motivo.' }

  const admin = createAdminClient()
  const { error } = await admin
    .from('crm_leads')
    .update({ etapa: 'nao_confirmado', motivo_nao_confirmado: motivo.trim() })
    .eq('id', leadId)
    .eq('company_id', companyId)
  if (error) return { error: error.message }

  revalidatePath('/marketing/crm')
  return { success: true }
}

/** Reabre um lead "Não confirmado" (volta pra "Em contato") */
export async function reabrirLeadAction(leadId: string, companyId: string) {
  const negado = await semAcesso('marketing.crm', companyId)
  if (negado) return negado

  const admin = createAdminClient()
  const { error } = await admin
    .from('crm_leads')
    .update({ etapa: 'em_contato', motivo_nao_confirmado: null })
    .eq('id', leadId)
    .eq('company_id', companyId)
  if (error) return { error: error.message }

  revalidatePath('/marketing/crm')
  return { success: true }
}
