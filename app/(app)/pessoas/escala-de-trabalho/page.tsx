import { cookies } from 'next/headers'
import { redirect, notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getViewerContext } from '@/lib/auth/viewer'
import { periodoDa, type Visao } from '@/lib/escala/periodo'
import { getFeriasEquipe, getPessoasFerias } from '../ferias/queries'
import { getAusencias, getTimeRecordsEntre } from '../registro-de-ponto/queries'
import { getConfigFolha } from '../folha-de-pagamento/queries'
import { fimDasFerias } from '@/lib/ferias/regras'
import { getFeriadosEmpresa, getScheduleRules, getScheduleExceptionsEntre, getActiveEmployees } from './queries'
import { getCompany } from '../../empresa/queries'
import { EscalaClient } from './components/escala-client'
import { exigirAcessoPagina } from '@/lib/auth/acesso'

export const dynamic = 'force-dynamic'

export default async function EscalaDeTrabalhoPage({
  searchParams,
}: {
  searchParams: Promise<{ data?: string; visao?: string }>
}) {
  await exigirAcessoPagina('pessoas.escala-de-trabalho')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const cookieStore = await cookies()
  const companyId = cookieStore.get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const params = await searchParams
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
  const data = /^\d{4}-\d{2}-\d{2}$/.test(params.data ?? '') && !Number.isNaN(Date.parse(params.data as string)) ? (params.data as string) : hoje
  const visao: Visao = params.visao === 'semana' ? 'semana' : 'mes'
  // O mês segue o período de apuração da folha (dia de corte em Pessoas → Configurações → Folha)
  const config = await getConfigFolha(companyId)
  const diaCorte = config.dia_corte
  const periodo = periodoDa(visao, data, diaCorte)

  const viewer = await getViewerContext(companyId)
  if (viewer?.isColaborador && !viewer.myEmployeeId) notFound()

  const [rulesAll, exceptionsAll, employeesAll, feriados, company, feriasAll, registrosAll, ausenciasAll, pessoasFerias] = await Promise.all([
    getScheduleRules(companyId),
    getScheduleExceptionsEntre(companyId, periodo.inicio, periodo.fim),
    getActiveEmployees(companyId),
    getFeriadosEmpresa(companyId),
    getCompany(companyId),
    getFeriasEquipe(companyId),
    getTimeRecordsEntre(companyId, periodo.inicio, periodo.fim),
    getAusencias(companyId),
    viewer?.isColaborador ? Promise.resolve([]) : getPessoasFerias(companyId),
  ])

  const myId       = viewer?.myEmployeeId
  const rules      = viewer?.isColaborador ? rulesAll.filter(r => r.employee_id === myId) : rulesAll
  const exceptions = viewer?.isColaborador ? exceptionsAll.filter(e => e.employee_id === myId) : exceptionsAll
  const employees  = viewer?.isColaborador ? employeesAll.filter(e => e.id === myId) : employeesAll
  const daPessoa   = (id: string) => !viewer?.isColaborador || id === myId
  // Férias aprovadas e pedidos que tocam o período
  const ferias     = feriasAll.filter((f) => (f.status === 'aprovada' || f.status === 'solicitada') && daPessoa(f.employee_id)
    && f.data_inicio <= periodo.fim && fimDasFerias(f.data_inicio, f.dias) >= periodo.inicio)
  // Ponto do período: registros e ausências (atestados, justificadas e as que aguardam análise)
  const registros  = registrosAll.filter((r) => daPessoa(r.employee_id))
  const ausencias  = ausenciasAll.filter((a) => a.status !== 'recusado' && daPessoa(a.employee_id) && a.data_inicio <= periodo.fim && a.data_fim >= periodo.inicio)

  return (
    <div className="w-full">
      <EscalaClient
        rules={rules}
        exceptions={exceptions}
        employees={employees}
        feriados={feriados}
        ferias={ferias}
        feriasTodas={viewer?.isColaborador ? [] : feriasAll}
        registros={registros}
        ausencias={ausencias}
        pessoasFerias={pessoasFerias}
        config={config}
        company={company}
        companyId={companyId}
        data={data}
        visao={visao}
        diaCorte={diaCorte}
        readOnly={viewer?.isColaborador ?? false}
      />
    </div>
  )
}
