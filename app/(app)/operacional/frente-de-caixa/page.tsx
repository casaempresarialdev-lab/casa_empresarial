import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getActiveCashSession, getProductsForPDV, getCashSessionSummary, dinheiroEsperado } from './queries'
import { PDVClient } from './components/pdv-client'
import { exigirAcessoPagina } from '@/lib/auth/acesso'

export const dynamic = 'force-dynamic'

export default async function FrenteDeCaixaPage() {
  await exigirAcessoPagina('operacional.frente-de-caixa')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const cookieStore = await cookies()
  const companyId = cookieStore.get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const cashSession = await getActiveCashSession(companyId, user.id)
  if (!cashSession) redirect('/operacional/caixa')

  const [products, resumo, { data: company }] = await Promise.all([
    getProductsForPDV(companyId),
    getCashSessionSummary(cashSession.id),
    createAdminClient().from('companies').select('nome_fantasia, razao_social, cnpj, logo_url').eq('id', companyId).maybeSingle(),
  ])
  const empresa = {
    nome: company?.nome_fantasia || company?.razao_social || '',
    cnpj: company?.cnpj ?? null,
    logoUrl: company?.logo_url ?? null,
  }

  return (
    <PDVClient
      companyId={companyId}
      cashSession={cashSession}
      products={products}
      empresa={empresa}
      esperado={dinheiroEsperado(cashSession, resumo)}
    />
  )
}
