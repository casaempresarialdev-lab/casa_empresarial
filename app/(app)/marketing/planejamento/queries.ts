import { createAdminClient } from '@/lib/supabase/server'
import type { Plano } from '@/lib/marketing/planejamento'

// Planejamento Estratégico (migration 20261227000137). Sem a migration, as listas voltam vazias.

const num = (v: unknown) => (v == null ? null : Number(v))
const plano = (r: Record<string, unknown>): Plano => ({
  ...(r as unknown as Plano),
  valor_inicial: num(r.valor_inicial),
  valor_atual: num(r.valor_atual),
  valor_alvo: num(r.valor_alvo),
})

export async function getPlanos(companyId: string): Promise<Plano[]> {
  const { data } = await createAdminClient()
    .from('planos_estrategicos')
    .select('*')
    .eq('company_id', companyId)
    .order('created_at', { ascending: true })
  return (data ?? []).map(plano)
}

export async function getPlanoById(id: string, companyId: string): Promise<Plano | null> {
  const { data } = await createAdminClient()
    .from('planos_estrategicos')
    .select('*')
    .eq('id', id)
    .eq('company_id', companyId)
    .maybeSingle()
  return data ? plano(data) : null
}
