import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getContacts, getActiveProducts } from '../queries'
import { PedidoCompraFormPage } from '../components/pedido-compra-form-page'
import { exigirAcessoPagina } from '@/lib/auth/acesso'

export const dynamic = 'force-dynamic'

export default async function NovoPedidoCompraPage() {
  await exigirAcessoPagina('operacional.pedidos-compra')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const cookieStore = await cookies()
  const companyId = cookieStore.get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const [contacts, products] = await Promise.all([getContacts(companyId), getActiveProducts(companyId)])

  return (
    <div className="w-full">
      <PedidoCompraFormPage companyId={companyId} order={null} contacts={contacts} products={products} />
    </div>
  )
}
