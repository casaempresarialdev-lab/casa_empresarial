import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getLeads, getProximasReunioes } from './queries'
import { CrmClient, type SecaoCrm } from './components/crm-client'

export const dynamic = 'force-dynamic'

// ?secao=kanban | nao-confirmados abre direto na seção (sem parâmetro: Leads)
export default async function CrmPage({ searchParams }: { searchParams: Promise<{ secao?: string }> }) {
  await exigirAcessoPagina('marketing.crm')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const { secao: s } = await searchParams
  const secao: SecaoCrm = s === 'kanban' || s === 'nao-confirmados' ? s : 'leads'

  const leads = await getLeads(companyId)
  const proximasReunioes = await getProximasReunioes(leads.map((l) => l.id))

  return (
    <div className="w-full">
      <CrmClient
        key={secao}
        leads={leads}
        proximasReunioes={Object.fromEntries(proximasReunioes)}
        companyId={companyId}
        secao={secao}
      />
    </div>
  )
}
