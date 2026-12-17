import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getComissoesPorVendedor, getCommissionRules, getFuncionariosComissao } from './queries'
import { ComissoesClient } from './components/comissoes-client'
import { exigirAcessoPagina } from '@/lib/auth/acesso'

export const dynamic = 'force-dynamic'

export default async function ComissoesPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; ano?: string }>
}) {
  await exigirAcessoPagina('operacional.comissoes')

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

  const startDate = `${ano}-${String(mes).padStart(2, '0')}-01`
  const endDate = new Date(ano, mes, 0).toISOString().split('T')[0]

  const [vendedores, rules, funcionarios] = await Promise.all([
    getComissoesPorVendedor(companyId, startDate, endDate),
    getCommissionRules(companyId),
    getFuncionariosComissao(companyId),
  ])

  const regraPadrao = rules.find((r) => r.employee_id === null) ?? null

  return (
    <div className="w-full">
      <ComissoesClient
        companyId={companyId}
        vendedores={vendedores}
        regraPadrao={regraPadrao}
        funcionarios={funcionarios}
        mes={mes}
        ano={ano}
      />
    </div>
  )
}
