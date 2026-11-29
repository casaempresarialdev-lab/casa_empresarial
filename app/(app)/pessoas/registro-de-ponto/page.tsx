import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getViewerContext } from '@/lib/auth/viewer'
import { getAjustes, getAusencias, getTimeRecordsEntre, getActiveEmployees } from './queries'
import { getConfigFolha } from '../folha-de-pagamento/queries'
import { competenciaDe, periodoDaCompetencia } from '@/lib/escala/periodo'
import { getFeriadosEmpresa, getScheduleRules, getScheduleExceptionsEntre } from '../escala-de-trabalho/queries'
import { PontoClient } from './components/ponto-client'
import { getCompany } from '../../empresa/queries'
import { exigirAcessoPagina } from '@/lib/auth/acesso'

export const dynamic = 'force-dynamic'

export default async function RegistroDePontoPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; ano?: string; aba?: string }>
}) {
  await exigirAcessoPagina('pessoas.registro-de-ponto')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const cookieStore = await cookies()
  const companyId = cookieStore.get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const params = await searchParams
  // Competência pelo período de apuração da folha: com dia de corte, hoje pode já ser do mês seguinte
  const config = await getConfigFolha(companyId)
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
  const [anoAtual, mesAtual] = competenciaDe(hoje, config.dia_corte).split('-')
  const mes = parseInt(params.mes ?? mesAtual)
  const ano = parseInt(params.ano ?? anoAtual)
  const periodo = periodoDaCompetencia(`${ano}-${String(mes).padStart(2, '0')}`, config.dia_corte)

  // O colaborador acompanha e ajusta o próprio ponto em Meu ponto
  const viewer = await getViewerContext(companyId)
  if (viewer?.isColaborador) redirect('/meu-ponto')

  const [records, employees, rules, exceptions, ajustes, feriados, ausencias, company] = await Promise.all([
    getTimeRecordsEntre(companyId, periodo.inicio, periodo.fim),
    getActiveEmployees(companyId),
    getScheduleRules(companyId),
    getScheduleExceptionsEntre(companyId, periodo.inicio, periodo.fim),
    getAjustes(companyId),
    getFeriadosEmpresa(companyId),
    getAusencias(companyId),
    getCompany(companyId),
  ])

  return (
    <div className="w-full">
      <PontoClient
        records={records}
        employees={employees}
        rules={rules}
        exceptions={exceptions}
        feriados={feriados}
        companyId={companyId}
        company={company}
        mes={mes}
        ano={ano}
        inicio={periodo.inicio}
        fim={periodo.fim}
        comCorte={!!config.dia_corte}
        toleranciaPadrao={config.tolerancia_minutos}
        ajustes={ajustes}
        ausencias={ausencias}
        abaInicial={params.aba === 'aprovacoes' ? 1 : params.aba === 'ausencias' ? 2 : 0}
      />
    </div>
  )
}
