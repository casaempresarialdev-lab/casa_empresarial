import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getContacts, getActiveProducts, getVendedores } from '../queries'
import { PedidoVendaFormPage } from '../components/pedido-venda-form-page'
import { exigirAcessoPagina } from '@/lib/auth/acesso'

export const dynamic = 'force-dynamic'

export default async function NovoPedidoVendaPage() {
  await exigirAcessoPagina('operacional.pedidos-venda')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const cookieStore = await cookies()
  const companyId = cookieStore.get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const [contacts, products, vendedores] = await Promise.all([
    getContacts(companyId),
    getActiveProducts(companyId),
    getVendedores(companyId),
  ])

  return (
    <div className="w-full">
      <PedidoVendaFormPage companyId={companyId} order={null} contacts={contacts} products={products} vendedores={vendedores} />
    </div>
  )
}
