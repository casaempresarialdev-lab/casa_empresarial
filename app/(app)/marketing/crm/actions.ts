'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/server'
import { semAcesso } from '@/lib/auth/acesso'
import { isEtapaFunil, type EtapaLead } from '@/lib/crm/types'

type Admin = ReturnType<typeof createAdminClient>

// Item 1 do PDF do Rodrigo (dez/2026): o CRM copia o protótipo.
// - Sem excluir lead: ele é cancelado (vai para "Leads não confirmados") e pode ser reativado.
// - A etapa muda no formulário do lead (o Kanban só mostra) e pelas reuniões da Agenda da Visão Geral.
// - Responsável, valor estimado e motivo do "não confirmado" saíram da tela (não existem no protótipo).

const MIGRATION_CAMPOS = '20261227000134_crm_lead_campos'

function parseLeadFields(formData: FormData) {
  const origem = (formData.get('origem') as string) || null
  return {
    nome: ((formData.get('nome') as string) ?? '').trim(),
    empresa: (formData.get('empresa') as string)?.trim() || null,
    telefone: (formData.get('telefone') as string)?.trim() || null,
    email: (formData.get('email') as string)?.trim() || null,
    // data_nascimento, origem_outro e interesse vêm da migration 20261227000134
    data_nascimento: (formData.get('data_nascimento') as string) || null,
    origem,
    origem_outro: origem === 'Outro' ? (formData.get('origem_outro') as string)?.trim() || null : null,
    campanha: (formData.get('campanha') as string)?.trim() || null,
    interesse: (formData.get('interesse') as string)?.trim() || null,
    observacoes: (formData.get('observacoes') as string)?.trim() || null,
  }
}

function validar(f: ReturnType<typeof parseLeadFields>, etapa: string | null) {
  const faltam: string[] = []
  if (!f.nome) faltam.push('Nome')
  if (!f.origem) faltam.push('Origem')
  if (f.origem === 'Outro' && !f.origem_outro) faltam.push('Qual outro meio?')
  if (!etapa) faltam.push('Etapa')
  if (faltam.length) return `Preencha: ${faltam.join(', ')}.`
  if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return 'Informe um e-mail válido, como nome@empresa.com.br.'
  if (etapa && !isEtapaFunil(etapa as EtapaLead)) return 'Escolha uma etapa válida.'
  return null
}

/** Coluna nova ainda não criada no banco: mensagem que diz o que fazer */
function erroBanco(error: { code?: string; message: string }) {
  if (error.code === 'PGRST204' || error.code === '42703') return `Execute a migration ${MIGRATION_CAMPOS} para salvar os novos campos do lead.`
  return error.message
}

/** Proposta aprovada: o lead vira Contato (cliente) e sai do funil como "Convertido" */
async function converterEmContato(admin: Admin, companyId: string, leadId: string) {
  const { data: lead } = await admin.from('crm_leads').select('*').eq('id', leadId).eq('company_id', companyId).maybeSingle()
  if (!lead) return { error: 'Lead não encontrado.' }
  if (lead.contact_id) return { contactId: lead.contact_id as string }

  const origem = lead.origem === 'Outro' && lead.origem_outro ? `Outro: ${lead.origem_outro}` : lead.origem
  const { data: contato, error: errC } = await admin
    .from('contacts')
    .insert({
      company_id: companyId,
      nome: lead.nome,
      tipo: lead.empresa ? 'PJ' : 'PF',
      papel: 'cliente',
      email: lead.email,
      telefone: lead.telefone,
      observacao: `Convertido do CRM — lead "${lead.nome}"${origem ? ` (origem: ${origem})` : ''}. Falta completar o CPF ou CNPJ.`,
    })
    .select('id')
    .single()
  if (errC || !contato) return { error: `Não foi possível converter em contato: ${errC?.message ?? 'erro desconhecido'}` }

  const { error } = await admin.from('crm_leads').update({ etapa: 'convertido', contact_id: contato.id }).eq('id', leadId)
  if (error) return { error: error.message }
  return { contactId: contato.id as string }
}

export async function criarLeadAction(companyId: string, formData: FormData) {
  const negado = await semAcesso('marketing.crm', companyId)
  if (negado) return negado

  const fields = parseLeadFields(formData)
  const etapa = (formData.get('etapa') as string) || 'novo'
  const invalido = validar(fields, etapa)
  if (invalido) return { error: invalido }

  const admin = createAdminClient()
  const { data, error } = await admin
    .from('crm_leads')
    .insert({ company_id: companyId, ...fields, etapa: etapa === 'proposta_aprovada' ? 'novo' : etapa })
    .select('id')
    .single()
  if (error || !data) return { error: error ? erroBanco(error) : 'Não foi possível criar o lead.' }

  let contactId: string | null = null
  if (etapa === 'proposta_aprovada') {
    const r = await converterEmContato(admin, companyId, data.id)
    if ('error' in r) return { error: r.error as string }
    contactId = r.contactId
  }

  revalidatePath('/marketing/crm')
  return { success: true, id: data.id as string, contactId }
}

export async function atualizarLeadAction(leadId: string, companyId: string, formData: FormData) {
  const negado = await semAcesso('marketing.crm', companyId)
  if (negado) return negado

  const admin = createAdminClient()
  const { data: atual } = await admin.from('crm_leads').select('etapa').eq('id', leadId).eq('company_id', companyId).maybeSingle()
  if (!atual) return { error: 'Lead não encontrado.' }

  const fields = parseLeadFields(formData)
  // Lead fora do funil (não confirmado ou convertido) mantém a etapa: o formulário não mostra o campo
  const foraDoFunil = !isEtapaFunil(atual.etapa as EtapaLead)
  const etapa = foraDoFunil ? (atual.etapa as string) : (formData.get('etapa') as string) || null
  const invalido = validar(fields, foraDoFunil ? 'novo' : etapa)
  if (invalido) return { error: invalido }

  const update: Record<string, unknown> = { ...fields }
  if (!foraDoFunil && etapa !== 'proposta_aprovada') update.etapa = etapa
  const { error } = await admin.from('crm_leads').update(update).eq('id', leadId).eq('company_id', companyId)
  if (error) return { error: erroBanco(error) }

  let contactId: string | null = null
  if (!foraDoFunil && etapa === 'proposta_aprovada') {
    const r = await converterEmContato(admin, companyId, leadId)
    if ('error' in r) return { error: r.error as string }
    contactId = r.contactId
  }

  revalidatePath('/marketing/crm')
  revalidatePath(`/marketing/crm/${leadId}`)
  return { success: true, id: leadId, contactId }
}

/** Cancela o lead: vai para "Leads não confirmados" e continua guardado */
export async function cancelarLeadAction(leadId: string, companyId: string) {
  const negado = await semAcesso('marketing.crm', companyId)
  if (negado) return negado

  const admin = createAdminClient()
  const { error } = await admin
    .from('crm_leads')
    .update({ etapa: 'nao_confirmado' })
    .eq('id', leadId)
    .eq('company_id', companyId)
    .neq('etapa', 'convertido')
  if (error) return { error: error.message }

  revalidatePath('/marketing/crm')
  revalidatePath(`/marketing/crm/${leadId}`)
  return { success: true }
}

/** Reativa um lead não confirmado: volta para "Novo", como no protótipo */
export async function reativarLeadAction(leadId: string, companyId: string) {
  const negado = await semAcesso('marketing.crm', companyId)
  if (negado) return negado

  const admin = createAdminClient()
  const { error } = await admin
    .from('crm_leads')
    .update({ etapa: 'novo', motivo_nao_confirmado: null })
    .eq('id', leadId)
    .eq('company_id', companyId)
    .eq('etapa', 'nao_confirmado')
  if (error) return { error: error.message }

  revalidatePath('/marketing/crm')
  revalidatePath(`/marketing/crm/${leadId}`)
  return { success: true }
}
