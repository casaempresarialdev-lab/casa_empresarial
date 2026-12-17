import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getProposalTemplates } from './queries'
import { PropostasClient } from './components/propostas-client'
import { exigirAcessoPagina } from '@/lib/auth/acesso'

export const dynamic = 'force-dynamic'

export default async function PropostasPage() {
  await exigirAcessoPagina('operacional.propostas')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const cookieStore = await cookies()
  const companyId = cookieStore.get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const templates = await getProposalTemplates(companyId)

  return (
    <div className="w-full">
      <PropostasClient companyId={companyId} templates={templates} />
    </div>
  )
}
