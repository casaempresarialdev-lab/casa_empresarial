import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getEtapasOrdensServico } from '../queries'
import { NovaColunaPage } from '../components/nova-coluna-page'
import { exigirAcessoPagina } from '@/lib/auth/acesso'

export const dynamic = 'force-dynamic'

export default async function NovaColunaOrdensServicoPage() {
  await exigirAcessoPagina('operacional.ordens-de-servico')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const cookieStore = await cookies()
  const companyId = cookieStore.get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const etapas = await getEtapasOrdensServico(companyId)

  return (
    <div className="w-full">
      <NovaColunaPage companyId={companyId} etapas={etapas} />
    </div>
  )
}
