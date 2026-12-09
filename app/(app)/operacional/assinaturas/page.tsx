import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getClientes, getProdutosServicosVinculaveis, getSubscriptionItems, getSubscriptions } from './queries'
import { AssinaturasClient } from './components/assinaturas-client'

export const dynamic = 'force-dynamic'

export default async function AssinaturasPage() {
  await exigirAcessoPagina('operacional.assinaturas')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const [subscriptions, items, clientes, produtosServicos] = await Promise.all([
    getSubscriptions(companyId),
    getSubscriptionItems(companyId),
    getClientes(companyId),
    getProdutosServicosVinculaveis(companyId),
  ])

  return (
    <div className="w-full">
      <AssinaturasClient
        subscriptions={subscriptions}
        items={items}
        clientes={clientes}
        produtosServicos={produtosServicos}
        companyId={companyId}
      />
    </div>
  )
}
