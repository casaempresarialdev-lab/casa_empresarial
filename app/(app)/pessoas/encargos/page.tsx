import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getEncargosAliquotas } from './queries'
import { getCustosDoMes, mesAnoDosParams } from '../folha-de-pagamento/queries-custos'
import { EncargosClient } from './components/encargos-client'
import { exigirAcessoPagina } from '@/lib/auth/acesso'

export const dynamic = 'force-dynamic'

export default async function EncargosPage({ searchParams }: { searchParams: Promise<{ mes?: string; ano?: string }> }) {
  await exigirAcessoPagina('pessoas.encargos')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const cookieStore = await cookies()
  const companyId = cookieStore.get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  // Mês escolhido (?mes=&ano=): mesmo cálculo da Folha de Pagamento daquele mês
  const mesAno = mesAnoDosParams(await searchParams)
  const [custos, aliquotas] = await Promise.all([
    getCustosDoMes(companyId, mesAno),
    getEncargosAliquotas(companyId),
  ])

  return (
    <div className="w-full">
      <EncargosClient custos={custos} aliquotas={aliquotas} companyId={companyId} />
    </div>
  )
}
