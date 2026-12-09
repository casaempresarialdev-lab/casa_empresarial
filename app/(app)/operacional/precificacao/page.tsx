import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getExternalCosts, getProdutosPrecificaveis, getRecipeItems } from './queries'
import { PrecificacaoClient } from './components/precificacao-client'

export const dynamic = 'force-dynamic'

export default async function PrecificacaoPage() {
  await exigirAcessoPagina('operacional.precificacao')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const [produtos, custosExternos, receitaItems] = await Promise.all([
    getProdutosPrecificaveis(companyId),
    getExternalCosts(companyId),
    getRecipeItems(companyId),
  ])

  return (
    <div className="w-full">
      <PrecificacaoClient
        produtos={produtos}
        custosExternos={custosExternos}
        receitaItems={receitaItems}
        companyId={companyId}
      />
    </div>
  )
}
