import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getTransactionsByPeriod, getSaldoInicialFluxo } from './queries'
import { getCategories } from '../categorias/queries'
import { getContacts } from '../../operacional/contatos/queries'
import { getBankAccounts, getCreditCards } from '../contas-cartoes/queries'
import { getCostCenters } from '../centro-de-custo/queries'
import { FluxoClient } from './components/fluxo-client'
import { exigirAcessoPagina } from '@/lib/auth/acesso'

export const dynamic = 'force-dynamic'

export default async function FluxoCaixaPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; ano?: string; conta?: string }>
}) {
  await exigirAcessoPagina('financeiro.fluxo-de-caixa')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const cookieStore = await cookies()
  const companyId = cookieStore.get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const params = await searchParams
  const now = new Date()
  const mes = parseInt(params.mes ?? String(now.getMonth() + 1))
  const ano = parseInt(params.ano ?? String(now.getFullYear()))
  const contaId = params.conta || undefined

  const startDate = `${ano}-${String(mes).padStart(2, '0')}-01`
  const endDate = new Date(ano, mes, 0).toISOString().split('T')[0] // último dia do mês

  const [transactions, categories, contacts, bankAccounts, creditCards, costCenters, saldoInicial] = await Promise.all([
    getTransactionsByPeriod(companyId, startDate, endDate, contaId),
    getCategories(companyId),
    getContacts(companyId),
    getBankAccounts(companyId),
    getCreditCards(companyId),
    getCostCenters(companyId),
    getSaldoInicialFluxo(companyId, startDate, contaId),
  ])

  return (
    <div className="w-full">
      <FluxoClient
        transactions={transactions}
        companyId={companyId}
        mes={mes}
        ano={ano}
        contaId={contaId ?? ''}
        saldoInicial={saldoInicial}
        categories={categories}
        contacts={contacts}
        bankAccounts={bankAccounts}
        creditCards={creditCards}
        costCenters={costCenters}
      />
    </div>
  )
}
