import type { createAdminClient } from '@/lib/supabase/server'

// Integração CRM ↔ Agenda principal (resposta do Rodrigo, 17/12/2026): a "Reunião marcada" não
// tem agenda própria do CRM — é um evento comum da Agenda principal (tabela reminders) linkado ao
// lead por reminders.crm_lead_id. Agendar avança a etapa; cancelar a única reunião futura reverte.
// Puro: chamado tanto de app/(app)/calendario/actions.ts quanto de app/(app)/marketing/crm/actions.ts.

type Admin = ReturnType<typeof createAdminClient>

/** Reunião criada e linkada ao lead: "Novo"/"Em contato" avança pra "Reunião marcada" */
export async function avancarLeadPorReuniao(admin: Admin, leadId: string) {
  const { data: lead } = await admin.from('crm_leads').select('etapa').eq('id', leadId).maybeSingle()
  if (lead && (lead.etapa === 'novo' || lead.etapa === 'em_contato')) {
    await admin.from('crm_leads').update({ etapa: 'reuniao_marcada' }).eq('id', leadId)
  }
}

/** Reunião cancelada: se não sobrar nenhuma futura ligada ao lead, volta pra "Em contato" */
export async function reverterLeadSemReuniao(admin: Admin, leadId: string) {
  const { data: lead } = await admin.from('crm_leads').select('etapa').eq('id', leadId).maybeSingle()
  if (!lead || lead.etapa !== 'reuniao_marcada') return
  const { count } = await admin
    .from('reminders')
    .select('id', { count: 'exact', head: true })
    .eq('crm_lead_id', leadId)
    .gte('data_hora', new Date().toISOString())
  if (!count) await admin.from('crm_leads').update({ etapa: 'em_contato' }).eq('id', leadId)
}
