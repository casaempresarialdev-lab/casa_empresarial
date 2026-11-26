import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getHealthSafetyRecords, getEmployeesForSS } from './queries'
import { getClinicas, getConfigAdmissao } from '../admissao/queries'
import { SegurancaClient } from './components/seguranca-client'
import { ClinicasParceiras } from './components/clinicas-parceiras'
import { exigirAcessoPagina } from '@/lib/auth/acesso'

export const dynamic = 'force-dynamic'

export default async function SegurancaSaudePage({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  await exigirAcessoPagina('pessoas.seguranca-saude')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const cookieStore = await cookies()
  const companyId = cookieStore.get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const [records, employees, clinicas, configAdmissao, { aba }] = await Promise.all([
    getHealthSafetyRecords(companyId),
    getEmployeesForSS(companyId),
    getClinicas(companyId),
    getConfigAdmissao(companyId),
    searchParams,
  ])

  return (
    <div className="w-full">
      <SegurancaClient
        records={records}
        employees={employees}
        companyId={companyId}
        abaInicial={aba === 'clinicas' ? 1 : 0}
        clinicasParceiras={<ClinicasParceiras companyId={companyId} clinicas={clinicas} temGuiaGeral={!!configAdmissao.exame_guia_path} />}
      />
    </div>
  )
}
