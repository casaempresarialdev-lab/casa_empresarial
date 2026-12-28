import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getServiceOrders, getEtapasOrdensServico } from './queries'
import { OrdensServicoClient } from './components/ordens-servico-client'
import { exigirAcessoPagina } from '@/lib/auth/acesso'

export const dynamic = 'force-dynamic'

export default async function OrdensDeServicoPage() {
  await exigirAcessoPagina('operacional.ordens-de-servico')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const cookieStore = await cookies()
  const companyId = cookieStore.get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const [orders, etapas] = await Promise.all([
    getServiceOrders(companyId),
    getEtapasOrdensServico(companyId),
  ])

  return (
    <div className="w-full">
      <OrdensServicoClient orders={orders} etapas={etapas} companyId={companyId} />
    </div>
  )
}
