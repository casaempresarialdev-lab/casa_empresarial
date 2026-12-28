import { createAdminClient } from '@/lib/supabase/server'
import type { EtapaLead } from '@/lib/crm/types'

export type Lead = {
  id: string
  company_id: string
  nome: string
  telefone: string | null
  email: string | null
  empresa: string | null
  // data_nascimento, origem_outro e interesse vêm da migration 20261227000134 ('*' tolera a coluna ausente)
  data_nascimento?: string | null
  origem: string | null
  origem_outro?: string | null
  campanha: string | null
  interesse?: string | null
  observacoes: string | null
  etapa: EtapaLead
  contact_id: string | null
  created_at: string
  updated_at: string
}

export async function getLeads(companyId: string): Promise<Lead[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('crm_leads')
    .select('*')
    .eq('company_id', companyId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as Lead[]
}

export async function getLeadById(id: string, companyId: string): Promise<Lead | null> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('crm_leads')
    .select('*')
    .eq('id', id)
    .eq('company_id', companyId)
    .maybeSingle()
  if (error) return null
  return data as Lead | null
}

export type ProximaReuniao = { id: string; data_hora: string; titulo: string }

/** Próxima reunião futura (Agenda da Visão Geral) de cada lead, para a lista e o Kanban */
export async function getProximasReunioes(leadIds: string[]): Promise<Map<string, ProximaReuniao>> {
  const m = new Map<string, ProximaReuniao>()
  if (!leadIds.length) return m
  const admin = createAdminClient()
  const { data } = await admin
    .from('reminders')
    .select('id, data_hora, titulo, crm_lead_id')
    .in('crm_lead_id', leadIds)
    .gte('data_hora', new Date().toISOString())
    .order('data_hora', { ascending: true })
  for (const r of data ?? []) {
    const leadId = r.crm_lead_id as string
    if (!m.has(leadId)) m.set(leadId, { id: r.id, data_hora: r.data_hora, titulo: r.titulo })
  }
  return m
}

export type ReuniaoLead = { id: string; data_hora: string; titulo: string; local: string | null; descricao: string | null }

/**
 * Todas as reuniões do lead (passadas e futuras). Não existe agenda do CRM: a reunião é um evento
 * comum da Agenda da Visão Geral (tabela reminders) ligado ao lead por crm_lead_id.
 */
export async function getReunioesDoLead(leadId: string): Promise<ReuniaoLead[]> {
  const admin = createAdminClient()
  const { data } = await admin
    .from('reminders')
    .select('*')
    .eq('crm_lead_id', leadId)
    .order('data_hora', { ascending: false })
  return (data ?? []).map((r) => ({
    id: r.id as string,
    data_hora: r.data_hora as string,
    titulo: r.titulo as string,
    local: (r.local as string | null) ?? null,
    descricao: (r.descricao as string | null) ?? null,
  }))
}
