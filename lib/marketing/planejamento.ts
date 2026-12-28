// Planejamento Estratégico (Marketing) — protótipo do Rodrigo, item 4 do PDF (dez/2026).
// Contas sem import de servidor: usadas pela lista, pela página do plano, pela Matriz SWOT e pela Visão geral.

import { hojeIso } from './calendario'

export const PL_AREAS = ['Administrativo', 'Operacional', 'Financeiro', 'Pessoas', 'Marketing'] as const
export const PL_FREQUENCIAS = ['Semanal', 'Quinzenal', 'Mensal', 'Trimestral'] as const
export const PL_PRIORIDADES = ['Alta', 'Média', 'Baixa'] as const
export const PL_ENCERRAMENTOS = ['Concluído', 'Cancelado'] as const
export const PL_OBJETIVOS = ['Força', 'Fraqueza', 'Oportunidade', 'Ameaça'] as const
export const PL_STATUS = ['Iniciado', 'Em andamento', 'Atrasado', 'Concluído', 'Cancelado'] as const
export type StatusPlano = (typeof PL_STATUS)[number]

/** Quadro da Matriz SWOT de cada Objetivo */
export const QUADRO_SWOT: Record<string, string> = { Força: 'Forças', Fraqueza: 'Fraquezas', Oportunidade: 'Oportunidades', Ameaça: 'Ameaças' }

export type Plano = {
  id: string
  area: string | null
  tema: string
  motivo: string | null
  meta: string | null
  indicador: string | null
  valor_inicial: number | null
  valor_atual: number | null
  valor_alvo: number | null
  plano_acao: string | null
  responsavel: string | null
  inicio: string | null
  prazo: string | null
  frequencia: string | null
  prioridade: string | null
  encerramento: string | null
  objetivo: string | null
  ir_para_alerta: boolean
  observacoes: string | null
}

/** Status automático: encerrado → Concluído/Cancelado; prazo passou → Atrasado; já começou → Em andamento */
export function statusPlano(p: Pick<Plano, 'encerramento' | 'inicio' | 'prazo'>, hoje = hojeIso()): StatusPlano {
  if (p.encerramento === 'Concluído' || p.encerramento === 'Cancelado') return p.encerramento
  if (p.prazo && p.prazo < hoje) return 'Atrasado'
  if (p.inicio && p.inicio <= hoje) return 'Em andamento'
  return 'Iniciado'
}

/** Progresso em %: quanto já andou do valor inicial até o alvo (serve para aumentar e para reduzir). Sem inicial, conta de 0. */
export function progressoPlano(p: Pick<Plano, 'valor_inicial' | 'valor_atual' | 'valor_alvo'>): number | null {
  const a = p.valor_atual, t = p.valor_alvo, b = p.valor_inicial ?? 0
  if (a == null || t == null || t === b) return null
  return Math.round(((a - b) / (t - b)) * 100)
}

export const limitar = (n: number) => Math.min(100, Math.max(0, n))
export const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)
export const numeroPl = (v: number | null | undefined) => (v == null ? '—' : v.toLocaleString('pt-BR'))

export const corStatusPlano = (s: StatusPlano): { fundo: string; cor: string } =>
  s === 'Atrasado' ? { fundo: '#FEE2E2', cor: '#B91C1C' } : s === 'Concluído' ? { fundo: '#DCFCE7', cor: '#15803D' } : { fundo: '#F3F4F6', cor: '#4B5563' }

/** Alertas da Visão geral: planos em aberto atrasados (nível 2) ou marcados "Ir para Alerta" (nível 1) */
export type AlertaPlano = { id: string; nivel: 1 | 2; texto: string }
export function alertasPlanos(planos: Plano[], hoje = hojeIso()): AlertaPlano[] {
  const r: AlertaPlano[] = []
  for (const p of planos) {
    const s = statusPlano(p, hoje)
    if (s === 'Concluído' || s === 'Cancelado') continue
    if (s === 'Atrasado') r.push({ id: p.id, nivel: 2, texto: `Plano atrasado: ${p.tema} (prazo ${p.prazo!.split('-').reverse().join('/')})` })
    else if (p.ir_para_alerta) r.push({ id: p.id, nivel: 1, texto: `Plano em alerta: ${p.tema}` })
  }
  return r.sort((a, b) => b.nivel - a.nivel)
}
