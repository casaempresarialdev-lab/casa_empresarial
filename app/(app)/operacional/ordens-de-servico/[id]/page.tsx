import { cookies } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getContacts, getEtapasOrdensServico, getFuncionarios, getProdutosServicos, getServiceOrder } from '../queries'
import { getSaleOrderByServiceOrderId } from '../../pedidos-venda/queries'
import { FichaOrdemServico } from './components/ficha-ordem-servico'

export const dynamic = 'force-dynamic'

export default async function FichaOrdemServicoPage({ params }: { params: Promise<{ id: string }> }) {
  await exigirAcessoPagina('operacional.ordens-de-servico')
  const { id } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const cookieStore = await cookies()
  const companyId = cookieStore.get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const admin = createAdminClient()
  const [order, etapas, contacts, funcionarios, produtos, companyRes] = await Promise.all([
    getServiceOrder(id, companyId),
    getEtapasOrdensServico(companyId),
    getContacts(companyId),
    getFuncionarios(companyId),
    getProdutosServicos(companyId),
    admin.from('companies').select('nome_fantasia, razao_social, cnpj').eq('id', companyId).single(),
  ])
  if (!order) notFound()
  const pedidoVenda = await getSaleOrderByServiceOrderId(order.id)

  const company = companyRes.data
  const companyName = company?.nome_fantasia || company?.razao_social || ''
  const companyCnpj = company?.cnpj || ''

  return (
    <div className="w-full">
      <FichaOrdemServico
        order={order} etapas={etapas} contacts={contacts} funcionarios={funcionarios} produtos={produtos} companyId={companyId}
        pedidoVenda={pedidoVenda} companyName={companyName} companyCnpj={companyCnpj}
      />
    </div>
  )
}
