import { createAdminClient } from '@/lib/supabase/server'
import type { EtapaLead } from '@/lib/crm/types'

export type Lead = {
  id: string
  company_id: string
  nome: string
  telefone: string | null
  email: string | null
  empresa: string | null
  origem: string | null
  campanha: string | null
  responsavel_id: string | null
  responsavel: { name: string } | null
  valor_estimado: number | null
  observacoes: string | null
  etapa: EtapaLead
  motivo_nao_confirmado: string | null
  contact_id: string | null
  created_at: string
  updated_at: string
}

const SELECT_COM_RESPONSAVEL = '*, responsavel:profiles(name)'

export async function getLeads(companyId: string): Promise<Lead[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('crm_leads')
    .select(SELECT_COM_RESPONSAVEL)
    .eq('company_id', companyId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as Lead[]
}

export async function getLeadById(id: string, companyId: string): Promise<Lead | null> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('crm_leads')
    .select(SELECT_COM_RESPONSAVEL)
    .eq('id', id)
    .eq('company_id', companyId)
    .maybeSingle()
  if (error) return null
  return data as unknown as Lead | null
}

/** Membros ativos da empresa, pro seletor de Responsável */
export async function getResponsaveis(companyId: string): Promise<{ id: string; nome: string }[]> {
  const admin = createAdminClient()
  const { data: membros } = await admin.from('company_members').select('profile_id').eq('company_id', companyId).eq('status', 'active')
  const ids = [...new Set((membros ?? []).map((m) => m.profile_id as string))]
  if (!ids.length) return []
  const { data: perfis } = await admin.from('profiles').select('id, name').in('id', ids)
  return (perfis ?? []).map((p) => ({ id: p.id, nome: p.name || 'Usuário' })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

export type ProximaReuniao = { id: string; data_hora: string; titulo: string }

/** Próxima reunião futura (Agenda principal) de cada lead, pra mostrar no cartão/ficha */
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
