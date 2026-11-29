// Situação de um dia de ponto (lista e quadro): o registro do dia comparado ao que a escala previa
import type { DayResult } from '@/lib/escala/generate'
import { horaDe } from '@/lib/validations/ponto'
import type { TimeRecord } from '../queries'

export type Status =
  | 'ok'
  | 'atraso'
  | 'saida_antecipada'
  | 'incompleto'
  | 'em_andamento'
  | 'pendente'
  | 'ausente'
  | 'folga'
  | 'folga_extra'
  | 'ferias'
  | 'falta'
  | 'atestado'
  | 'previsto'
  | 'sem_escala'

export type SituacaoInfo = { label: string; color: string; bg: string; status: Status }

export const horariosDe = (r: TimeRecord | null) => (r?.batidas ?? []).map((b) => b.em)
/** A última batida só é saída quando o número de batidas é par */
export const saidaDe = (h: string[]) => (h.length && h.length % 2 === 0 ? h[h.length - 1] : null)

/** Minutos do dia no horário de Brasília */
function minutosDoDia(ts: string) {
  const [h, m] = horaDe(ts).split(':').map(Number)
  return h * 60 + m
}

export function getSituacao(
  record: TimeRecord | null,
  dayResult: DayResult | null,
  toleranciaMin: number,
  isToday: boolean,
  isFuture: boolean,
): SituacaoInfo {
  if (record?.tipo === 'ferias') return { label: 'Férias',  color: '#1E8449', bg: '#E9F7EF', status: 'ferias' }
  if (record?.tipo === 'falta')  return { label: 'Falta',   color: '#C0392B', bg: '#FDEDEC', status: 'falta'  }
  if (record?.tipo === 'atestado') return { label: 'Atestado', color: '#2471A3', bg: '#EBF5FB', status: 'atestado' }

  const noSchedule = !dayResult || dayResult.tipo === 'sem_regra'
  if (noSchedule) {
    if (!record) return { label: 'Sem escala', color: '#BDC3C7', bg: '#F8F9FA', status: 'sem_escala' }
    return { label: 'Normal', color: '#17A589', bg: '#EAF4F4', status: 'ok' }
  }

  if (dayResult.tipo === 'folga') {
    if (!record || record.tipo === 'folga')
      return { label: 'Folga', color: '#7F8C8D', bg: '#F2F3F4', status: 'folga' }
    return { label: 'Extra na folga', color: '#2471A3', bg: '#EBF5FB', status: 'folga_extra' }
  }

  const horarios = horariosDe(record)
  const saida = saidaDe(horarios)

  if (!record || !horarios.length) {
    if (isFuture) return { label: 'Previsto',   color: '#2471A3', bg: '#EBF5FB', status: 'previsto'   }
    if (isToday)  return { label: 'Pendente', color: '#7F8C8D', bg: '#F2F3F4', status: 'pendente' }
    return { label: 'Ausente', color: '#C0392B', bg: '#FDEDEC', status: 'ausente' }
  }

  if (!saida) {
    if (isToday) return { label: 'Em andamento', color: '#D35400', bg: '#FDEBD0', status: 'em_andamento' }
    return { label: 'Sem saída', color: '#E67E22', bg: '#FDEBD0', status: 'incompleto' }
  }

  if (record.tipo === 'folga') return { label: 'Folga não prevista', color: '#8E44AD', bg: '#F4ECF7', status: 'folga_extra' }

  let isLate = false, lateMin = 0, isEarlyOut = false

  if (dayResult.hora_entrada) {
    const [eh, em] = dayResult.hora_entrada.split(':').map(Number)
    lateMin = minutosDoDia(horarios[0]) - (eh * 60 + em)
    if (lateMin > toleranciaMin) isLate = true
  }

  if (dayResult.hora_saida) {
    const [sh, sm] = dayResult.hora_saida.split(':').map(Number)
    if (minutosDoDia(saida) < sh * 60 + sm) isEarlyOut = true
  }

  if (isLate)     return { label: `Atraso ${lateMin}min`, color: '#D35400', bg: '#FDEBD0', status: 'atraso'           }
  if (isEarlyOut) return { label: 'Saída antecipada',     color: '#D35400', bg: '#FDEBD0', status: 'saida_antecipada' }
  return { label: 'No prazo', color: '#17A589', bg: '#EAF4F4', status: 'ok' }
}

// ── Marca do dia no quadro (escala de trabalho): o que aconteceu no ponto ─────

export type TipoMarca = 'presenca' | 'falta' | 'folga' | 'ferias' | 'atestado' | 'outro'
export type MarcaPonto = { texto: string; titulo: string; estilo: { backgroundColor?: string; color?: string; boxShadow?: string }; tipo: TipoMarca }

/** Cores das marcas (as mesmas da lista de registros) */
export const ESTILO_PONTO = {
  presenca: { backgroundColor: '#EAF4F4', color: '#17A589' },
  atraso: { backgroundColor: '#FDEBD0', color: '#D35400' },
  falta: { backgroundColor: '#FDEDEC', color: '#C0392B' },
  folga: { backgroundColor: 'var(--color-brand)', color: '#fff' },
  extra: { backgroundColor: '#EBF5FB', color: '#2471A3', boxShadow: 'inset 0 0 0 1.5px #2471A3' },
  ferias: { backgroundColor: '#1E8449', color: '#fff' },
  atestado: { backgroundColor: '#2471A3', color: '#fff' },
  justificada: { backgroundColor: '#D6EAF8', color: '#1F618D' },
  pendente: { backgroundColor: '#FEF3C7', color: '#B45309' },
  previsto: { color: 'var(--color-text-muted)' },
}

export const LEGENDA_PONTO: [string, MarcaPonto['estilo'], string][] = [
  ['P', ESTILO_PONTO.presenca, 'Presente'],
  ['P', ESTILO_PONTO.atraso, 'Atraso ou saída antecipada'],
  ['!', ESTILO_PONTO.atraso, 'Sem saída'],
  ['X', ESTILO_PONTO.falta, 'Falta'],
  ['E', ESTILO_PONTO.extra, 'Trabalho na folga'],
  ['A', ESTILO_PONTO.atestado, 'Atestado'],
  ['J', ESTILO_PONTO.justificada, 'Ausência justificada'],
  ['?', ESTILO_PONTO.pendente, 'Ausência aguardando análise'],
]

/** Ausência (atestado, luto...) que cobre o dia, como vem do registro de ponto */
export type AusenciaDia = { tipo: string; status: 'pendente' | 'abonado' | 'recusado' }

/**
 * O que aconteceu no dia, pelo ponto: presença (no prazo ou com atraso), falta, atestado, ausência justificada,
 * folga ou férias. Sem nada a mostrar (sem escala e sem registro), null.
 */
export function marcaDoPonto(opcoes: {
  record: TimeRecord | null
  day: DayResult | null
  emFerias: boolean
  ausencia: AusenciaDia | null
  tolerancia: number
  data: string
  hoje: string
  rotuloAusencia: (tipo: string) => string
}): MarcaPonto | null {
  const { record, day, emFerias, ausencia, tolerancia, data, hoje, rotuloAusencia } = opcoes
  const M = ESTILO_PONTO
  if (emFerias || record?.tipo === 'ferias') return { texto: 'Fe', titulo: 'Férias', estilo: M.ferias, tipo: 'ferias' }
  if (record?.tipo === 'atestado' || (ausencia?.status === 'abonado' && ausencia.tipo === 'atestado')) return { texto: 'A', titulo: 'Atestado', estilo: M.atestado, tipo: 'atestado' }
  if (ausencia?.status === 'abonado') return { texto: 'J', titulo: rotuloAusencia(ausencia.tipo), estilo: M.justificada, tipo: 'atestado' }

  const sit = getSituacao(record, day, tolerancia, data === hoje, data > hoje)
  switch (sit.status) {
    case 'ok': return { texto: 'P', titulo: sit.label, estilo: M.presenca, tipo: 'presenca' }
    case 'atraso':
    case 'saida_antecipada': return { texto: 'P', titulo: sit.label, estilo: M.atraso, tipo: 'presenca' }
    case 'incompleto':
    case 'em_andamento': return { texto: '!', titulo: sit.label, estilo: M.atraso, tipo: 'presenca' }
    case 'falta': return { texto: 'X', titulo: 'Falta', estilo: M.falta, tipo: 'falta' }
    case 'ausente': return ausencia?.status === 'pendente'
      ? { texto: '?', titulo: `${rotuloAusencia(ausencia.tipo)} aguardando análise`, estilo: M.pendente, tipo: 'outro' }
      : { texto: 'X', titulo: 'Ausente (sem ponto)', estilo: M.falta, tipo: 'falta' }
    case 'folga': return { texto: 'F', titulo: 'Folga', estilo: M.folga, tipo: 'folga' }
    case 'folga_extra': return { texto: 'E', titulo: sit.label, estilo: M.extra, tipo: 'presenca' }
    case 'ferias': return { texto: 'Fe', titulo: 'Férias', estilo: M.ferias, tipo: 'ferias' }
    case 'atestado': return { texto: 'A', titulo: 'Atestado', estilo: M.atestado, tipo: 'atestado' }
    case 'pendente':
    case 'previsto': return { texto: '·', titulo: sit.label, estilo: M.previsto, tipo: 'outro' }
    default: return null
  }
}
