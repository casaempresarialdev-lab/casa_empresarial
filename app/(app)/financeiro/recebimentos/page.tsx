import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getAllTransactions, getPaymentRequests, getSolicitacaoToken } from '../fluxo-de-caixa/queries'
import { getCategories } from '../categorias/queries'
import { getContacts } from '../../operacional/contatos/queries'
import { getBankAccounts, getCreditCards } from '../contas-cartoes/queries'
import { getCostCenters } from '../centro-de-custo/queries'
import { LancamentosClient } from '../fluxo-de-caixa/components/lancamentos-client'
import { exigirAcessoPagina } from '@/lib/auth/acesso'

export const dynamic = 'force-dynamic'

export default async function RecebimentosPage() {
  await exigirAcessoPagina('financeiro.recebimentos')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const cookieStore = await cookies()
  const companyId = cookieStore.get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const [transactions, categories, contacts, bankAccounts, creditCards, costCenters, solicitacoes, solicitacaoToken] = await Promise.all([
    getAllTransactions(companyId, 'recebimento'),
    getCategories(companyId),
    getContacts(companyId),
    getBankAccounts(companyId),
    getCreditCards(companyId),
    getCostCenters(companyId),
    getPaymentRequests(companyId, 'recebimento'),
    getSolicitacaoToken(companyId),
  ])

  return (
    <div className="w-full">
      <LancamentosClient
        transactions={transactions}
        tipo="recebimento"
        companyId={companyId}
        categories={categories}
        contacts={contacts}
        bankAccounts={bankAccounts}
        creditCards={creditCards}
        costCenters={costCenters}
        solicitacoes={solicitacoes}
        solicitacaoToken={solicitacaoToken}
      />
    </div>
  )
}
