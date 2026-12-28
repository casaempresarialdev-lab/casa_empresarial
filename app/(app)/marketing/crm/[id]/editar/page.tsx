import { cookies } from 'next/headers'
import { redirect, notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getLeadById } from '../../queries'
import { LeadFormPage } from '../../components/lead-form-page'

export const dynamic = 'force-dynamic'

export default async function EditarLeadPage({ params }: { params: Promise<{ id: string }> }) {
  await exigirAcessoPagina('marketing.crm')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const { id } = await params
  const lead = await getLeadById(id, companyId)
  if (!lead) notFound()
  // Lead convertido já é cliente: o cadastro continua em Contatos
  if (lead.etapa === 'convertido') redirect(`/marketing/crm/${lead.id}`)

  return (
    <div className="w-full">
      <LeadFormPage companyId={companyId} lead={lead} />
    </div>
  )
}
