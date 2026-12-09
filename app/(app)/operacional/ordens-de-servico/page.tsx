import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getServiceOrders, getContacts, getServiceOrderStages, getFuncionarios, getProdutosServicos } from './queries'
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

  const [orders, contacts, stages, funcionarios, produtos] = await Promise.all([
    getServiceOrders(companyId),
    getContacts(companyId),
    getServiceOrderStages(companyId),
    getFuncionarios(companyId),
    getProdutosServicos(companyId),
  ])

  return (
    <div className="w-full">
      <OrdensServicoClient
        orders={orders}
        contacts={contacts}
        stages={stages}
        funcionarios={funcionarios}
        produtos={produtos}
        companyId={companyId}
      />
    </div>
  )
}
