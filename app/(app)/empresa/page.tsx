import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getCompany, getCompanyBanks } from './queries'
import { EmpresaAbas } from './components/empresa-abas'
import { exigirAcessoPagina } from '@/lib/auth/acesso'

export const dynamic = 'force-dynamic'

export default async function EmpresaPage({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  // Links antigos da aba Estrutura: agora é Pessoas → Organograma
  if ((await searchParams).aba === 'estrutura') redirect('/pessoas/organograma')

  await exigirAcessoPagina('sistema.empresa')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const cookieStore = await cookies()
  const companyId = cookieStore.get('active_company_id')?.value

  const [company, banks] = await Promise.all([
    companyId ? getCompany(companyId) : null,
    companyId ? getCompanyBanks(companyId) : [],
  ])

  return <EmpresaAbas company={company} banks={banks} />
}
