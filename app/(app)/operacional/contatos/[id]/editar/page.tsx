import { cookies } from 'next/headers'
import { redirect, notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getContactById } from '../../queries'
import { ContatoFormPage } from '../../components/contato-form-page'

export const dynamic = 'force-dynamic'

export default async function EditarContatoPage({ params }: { params: Promise<{ id: string }> }) {
  await exigirAcessoPagina('operacional.contatos')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const { id } = await params
  const contact = await getContactById(id, companyId)
  if (!contact) notFound()

  return (
    <div className="w-full">
      <ContatoFormPage companyId={companyId} contact={contact} />
    </div>
  )
}
