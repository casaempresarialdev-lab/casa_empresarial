import { cookies } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getContacts, getEtapasOrdensServico, getFuncionarios, getProdutosServicos, getServiceOrder } from '../queries'
import { getSaleOrderByServiceOrderId } from '../../pedidos-venda/queries'
import { getProposalTemplates } from '../../propostas/queries'
import { enderecoEmpresa } from '@/lib/propostas/types'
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
  const [order, etapas, contacts, funcionarios, produtos, companyRes, templates] = await Promise.all([
    getServiceOrder(id, companyId),
    getEtapasOrdensServico(companyId),
    getContacts(companyId),
    getFuncionarios(companyId),
    getProdutosServicos(companyId),
    admin.from('companies').select('nome_fantasia, razao_social, cnpj, logo_url, logradouro, numero, bairro, cidade, uf').eq('id', companyId).single(),
    getProposalTemplates(companyId),
  ])
  if (!order) notFound()
  const pedidoVenda = await getSaleOrderByServiceOrderId(order.id)

  const company = companyRes.data
  const empresa = {
    nome: company?.nome_fantasia || company?.razao_social || '',
    cnpj: company?.cnpj ?? '',
    logo_url: company?.logo_url ?? null,
    endereco: enderecoEmpresa(company ?? null),
  }

  return (
    <div className="w-full">
      <FichaOrdemServico
        order={order} etapas={etapas} contacts={contacts} funcionarios={funcionarios} produtos={produtos} companyId={companyId}
        pedidoVenda={pedidoVenda} empresa={empresa} templates={templates}
      />
    </div>
  )
}
