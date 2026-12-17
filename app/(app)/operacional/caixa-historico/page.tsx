import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getCashSessionsHistory } from '../frente-de-caixa/queries'
import { CaixaHistoricoClient } from './components/caixa-historico-client'

export const dynamic = 'force-dynamic'

export default async function CaixaHistoricoPage() {
  await exigirAcessoPagina('operacional.caixa-historico')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const sessoes = await getCashSessionsHistory(companyId)

  return (
    <div className="w-full">
      <CaixaHistoricoClient sessoes={sessoes} />
    </div>
  )
}
