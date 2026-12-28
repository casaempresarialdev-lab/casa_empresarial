import { cookies } from 'next/headers'
import { redirect, notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getContacts, getActiveProducts, getVendedores, getSaleOrderById } from '../../queries'
import { PedidoVendaFormPage } from '../../components/pedido-venda-form-page'
import { exigirAcessoPagina } from '@/lib/auth/acesso'

export const dynamic = 'force-dynamic'

interface Props {
  params: Promise<{ id: string }>
}

export default async function EditarPedidoVendaPage({ params }: Props) {
  await exigirAcessoPagina('operacional.pedidos-venda')

  const { id } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const cookieStore = await cookies()
  const companyId = cookieStore.get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const [order, contacts, products, vendedores] = await Promise.all([
    getSaleOrderById(id, companyId),
    getContacts(companyId),
    getActiveProducts(companyId),
    getVendedores(companyId),
  ])
  if (!order) notFound()
  // Pedido gerado pela Ordem de Serviço: a edição é pela ordem
  if (order.service_order_id) redirect(`/operacional/ordens-de-servico/${order.service_order_id}`)

  return (
    <div className="w-full">
      <PedidoVendaFormPage companyId={companyId} order={order} contacts={contacts} products={products} vendedores={vendedores} />
    </div>
  )
}
