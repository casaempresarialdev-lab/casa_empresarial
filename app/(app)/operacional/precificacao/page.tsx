import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getExternalCosts, getProdutosPrecificaveis, getRecipeItems } from './queries'
import { PrecificacaoClient } from './components/precificacao-client'

export const dynamic = 'force-dynamic'

interface Props {
  searchParams: Promise<{ item?: string }>
}

export default async function PrecificacaoPage({ searchParams }: Props) {
  await exigirAcessoPagina('operacional.precificacao')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const { item } = await searchParams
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
        itemInicial={item ?? null}
      />
    </div>
  )
}
