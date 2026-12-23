import { cookies } from 'next/headers'
import { redirect, notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getTransactionById } from '../queries'
import { getCategories } from '../../categorias/queries'
import { getContacts } from '../../../operacional/contatos/queries'
import { getBankAccounts, getCreditCards } from '../../contas-cartoes/queries'
import { getCostCenters } from '../../centro-de-custo/queries'
import { ViewLancamento } from './components/view-lancamento'
import { exigirAcessoPagina } from '@/lib/auth/acesso'

export const dynamic = 'force-dynamic'

interface Props {
  params: Promise<{ id: string }>
}

export default async function LancamentoPage({ params }: Props) {
  await exigirAcessoPagina('financeiro.fluxo-de-caixa')

  const { id } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const cookieStore = await cookies()
  const companyId = cookieStore.get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const [transaction, categories, contacts, bankAccounts, creditCards, costCenters] = await Promise.all([
    getTransactionById(companyId, id),
    getCategories(companyId),
    getContacts(companyId),
    getBankAccounts(companyId),
    getCreditCards(companyId),
    getCostCenters(companyId),
  ])
  if (!transaction) notFound()

  return (
    <div className="w-full">
      <ViewLancamento
        transaction={transaction}
        companyId={companyId}
        categories={categories}
        contacts={contacts}
        bankAccounts={bankAccounts}
        creditCards={creditCards}
        costCenters={costCenters}
      />
    </div>
  )
}
