import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getLeads, getResponsaveis, getProximasReunioes } from './queries'
import { CrmClient } from './components/crm-client'

export const dynamic = 'force-dynamic'

export default async function CrmPage() {
  await exigirAcessoPagina('marketing.crm')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const leads = await getLeads(companyId)
  const [responsaveis, proximasReunioes] = await Promise.all([
    getResponsaveis(companyId),
    getProximasReunioes(leads.map((l) => l.id)),
  ])

  return (
    <div className="w-full">
      <CrmClient
        leads={leads}
        responsaveis={responsaveis}
        proximasReunioes={Object.fromEntries(proximasReunioes)}
        companyId={companyId}
      />
    </div>
  )
}
