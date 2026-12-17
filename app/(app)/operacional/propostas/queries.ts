import { createAdminClient } from '@/lib/supabase/server'
import type { PropostaBloco } from '@/lib/propostas/types'

export type ProposalTemplate = {
  id: string
  company_id: string
  nome: string
  blocos: PropostaBloco[]
  created_at: string
  updated_at: string
}

export async function getProposalTemplates(companyId: string): Promise<ProposalTemplate[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('proposal_templates')
    .select('id, company_id, nome, blocos, created_at, updated_at')
    .eq('company_id', companyId)
    .order('nome', { ascending: true })

  if (error) throw error
  return (data ?? []) as unknown as ProposalTemplate[]
}

export async function getProposalTemplateById(id: string, companyId: string): Promise<ProposalTemplate | null> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('proposal_templates')
    .select('id, company_id, nome, blocos, created_at, updated_at')
    .eq('id', id)
    .eq('company_id', companyId)
    .maybeSingle()

  if (error || !data) return null
  return data as unknown as ProposalTemplate
}
