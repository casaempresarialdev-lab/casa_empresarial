import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { ContatoFormPage } from '../components/contato-form-page'

export const dynamic = 'force-dynamic'

export default async function NovoContatoPage() {
  await exigirAcessoPagina('operacional.contatos')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  return (
    <div className="w-full">
      <ContatoFormPage companyId={companyId} contact={null} />
    </div>
  )
}
