import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getSaleOrders } from './queries'
import { PedidosVendaClient } from './components/pedidos-venda-client'
import { exigirAcessoPagina } from '@/lib/auth/acesso'

export const dynamic = 'force-dynamic'

export default async function PedidosVendaPage() {
  await exigirAcessoPagina('operacional.pedidos-venda')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const cookieStore = await cookies()
  const companyId = cookieStore.get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const orders = await getSaleOrders(companyId)

  return (
    <div className="w-full">
      <PedidosVendaClient orders={orders} />
    </div>
  )
}
