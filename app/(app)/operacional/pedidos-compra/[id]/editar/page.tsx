import { cookies } from 'next/headers'
import { redirect, notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getContacts, getActiveProducts, getPurchaseOrderById } from '../../queries'
import { PedidoCompraFormPage } from '../../components/pedido-compra-form-page'
import { exigirAcessoPagina } from '@/lib/auth/acesso'

export const dynamic = 'force-dynamic'

interface Props {
  params: Promise<{ id: string }>
}

export default async function EditarPedidoCompraPage({ params }: Props) {
  await exigirAcessoPagina('operacional.pedidos-compra')

  const { id } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const cookieStore = await cookies()
  const companyId = cookieStore.get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const [order, contacts, products] = await Promise.all([
    getPurchaseOrderById(id, companyId),
    getContacts(companyId),
    getActiveProducts(companyId),
  ])
  if (!order) notFound()

  return (
    <div className="w-full">
      <PedidoCompraFormPage companyId={companyId} order={order} contacts={contacts} products={products} />
    </div>
  )
}
