'use server'

import { podeVerFuncionario } from '@/lib/funcionario-acesso'
import type { ScheduleRule } from '@/lib/escala/generate'
import type { TipoSS } from '@/lib/seguranca'
import type { FeriasEquipe } from '../ferias/queries'
import { getConfigFolha } from '../folha-de-pagamento/queries'

export type RegistroSaude = { id: string; tipo: TipoSS; titulo: string; data: string | null; data_vencimento: string | null; resultado: string | null; observacao: string | null }
export type AtestadoFicha = { id: string; data_inicio: string; data_fim: string; tipo: string; motivo: string | null; status: string; anexo_nome: string | null; temAnexo: boolean }

export type ResumoFicha = {
  ferias: FeriasEquipe[]
  saude: RegistroSaude[]
  atestados: AtestadoFicha[]
  /** Padrão de escala em vigor hoje (ou o próximo, se ainda não começou) */
  escala: ScheduleRule | null
  /** Quem calcula a folha: define o cabeçalho do recibo de férias */
  responsavel: 'sistema' | 'contabilidade'
}

const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())

/** O que a ficha mostra dos outros módulos: férias, saúde e segurança, ausências com atestado e a escala */
export async function resumoFichaAction(employeeId: string): Promise<{ error: string } | ResumoFicha> {
  const r = await podeVerFuncionario(employeeId)
  if ('error' in r) return { error: r.error }
  const { admin, companyId } = r

  const [ferias, saude, ausencias, regras, config] = await Promise.all([
    admin.from('employee_vacations').select('*').eq('company_id', companyId).eq('employee_id', employeeId).order('data_inicio', { ascending: false }),
    admin.from('health_safety_records').select('id, tipo, titulo, data, data_vencimento, resultado, observacao').eq('company_id', companyId).eq('employee_id', employeeId).order('data', { ascending: false, nullsFirst: false }),
    admin.from('time_absences').select('id, data_inicio, data_fim, tipo, motivo, status, anexo_path, anexo_nome').eq('company_id', companyId).eq('employee_id', employeeId).order('data_inicio', { ascending: false }),
    admin.from('employee_schedule_rules').select('*').eq('company_id', companyId).eq('employee_id', employeeId).order('data_inicio', { ascending: true }),
    getConfigFolha(companyId),
  ])

  const dia = hoje()
  const lista = (regras.data ?? []) as ScheduleRule[]
  const escala = lista.find((x) => x.data_inicio <= dia && (!x.data_fim || x.data_fim >= dia)) ?? lista.find((x) => x.data_inicio > dia) ?? null

  type LinhaAusencia = Omit<AtestadoFicha, 'temAnexo'> & { anexo_path: string | null }
  return {
    // Sem a migration das férias novas, as antigas contam como aprovadas (igual à página de Férias)
    ferias: ((ferias.data ?? []) as (FeriasEquipe & { status?: string | null; origem?: string | null })[]).map((f) => ({
      ...f,
      dias_abono: f.dias_abono ?? 0,
      status: (f.status ?? 'aprovada') as FeriasEquipe['status'],
      origem: (f.origem ?? 'gestor') as FeriasEquipe['origem'],
      periodo_inicio: f.periodo_inicio ?? null,
      resposta: f.resposta ?? null,
      decidido_por_nome: f.decidido_por_nome ?? null,
      decidido_em: f.decidido_em ?? null,
    })),
    saude: (saude.data ?? []) as RegistroSaude[],
    // Ausências justificadas (atestado, acompanhamento...): sem a migration, nenhuma
    atestados: ((ausencias.data ?? []) as LinhaAusencia[]).map(({ anexo_path, ...a }) => ({ ...a, temAnexo: !!anexo_path })),
    escala,
    responsavel: config.responsavel_calculo,
  }
}

/** Link temporário do anexo de uma ausência (atestado) */
export async function getAnexoAusenciaUrlAction(employeeId: string, id: string): Promise<{ url?: string; error?: string }> {
  const r = await podeVerFuncionario(employeeId)
  if ('error' in r) return { error: r.error }
  const { data } = await r.admin.from('time_absences').select('anexo_path').eq('id', id).eq('employee_id', employeeId).maybeSingle()
  if (!data?.anexo_path) return { error: 'Arquivo não encontrado.' }
  const { data: url } = await r.admin.storage.from('documentos').createSignedUrl(data.anexo_path as string, 300)
  if (!url) return { error: 'Não foi possível abrir o anexo.' }
  return { url: url.signedUrl }
}
