import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getActiveCashSession } from '../../frente-de-caixa/queries'
import { AbrirCaixaPage } from '../components/abrir-caixa-page'

export const dynamic = 'force-dynamic'

export default async function AbrirCaixaRoute() {
  await exigirAcessoPagina('operacional.frente-de-caixa')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  if (await getActiveCashSession(companyId, user.id)) redirect('/operacional/caixa')

  const { data: profile } = await createAdminClient().from('profiles').select('name').eq('id', user.id).maybeSingle()

  return (
    <div className="w-full">
      <AbrirCaixaPage companyId={companyId} operadorPadrao={profile?.name ?? ''} />
    </div>
  )
}
