// Nome e regras de folga de uma escala, em texto. Puro: servidor e tela.
import type { FolgaPattern, ScheduleRule } from './generate'

const NOMES = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
/** Ordem de exibição: a semana começa na segunda */
const ORDEM = [1, 2, 3, 4, 5, 6, 0]

/** Folga semanal repetida a cada N semanas, a partir de uma data (a primeira folga) */
export type RegraFolga = { dia: number; intervalo: number; ref: string | null }

/** As regras de folga de uma escala semanal (dias fixos e os que se repetem a cada N semanas) */
export function regrasDeFolga(r: Pick<ScheduleRule, 'dias_folga' | 'folga_patterns'>): RegraFolga[] {
  const fixas = r.dias_folga.map((dia) => ({ dia, intervalo: 1, ref: null }))
  const extras = (r.folga_patterns ?? []).flatMap((p: FolgaPattern): RegraFolga[] =>
    p.tipo === 'intervalo_semanas' ? [{ dia: p.dia, intervalo: p.intervalo, ref: p.data_ref }]
      : p.tipo === 'quinzenal' ? [{ dia: p.dia, intervalo: 2, ref: p.data_ref }]
        : [])
  return [...fixas, ...extras].sort((a, b) => ORDEM.indexOf(a.dia) - ORDEM.indexOf(b.dia) || a.intervalo - b.intervalo)
}

/** Nome da escala: "12x36", "Folga Sáb, Dom", "Folga Seg · Dom a cada 3 semanas" */
export function nomeDaEscala(r: ScheduleRule | null) {
  if (!r) return 'Sem escala'
  if (r.tipo_escala === 'ciclo') return r.ciclo_trabalho_dias === 1 && r.ciclo_folga_dias === 1 ? '12x36' : `${r.ciclo_trabalho_dias}x${r.ciclo_folga_dias}`
  const regras = regrasDeFolga(r)
  if (!regras.length) return 'Sem folga fixa'
  const semanais = regras.filter((x) => x.intervalo === 1).map((x) => NOMES[x.dia])
  const outras = regras.filter((x) => x.intervalo > 1).map((x) => `${NOMES[x.dia]} a cada ${x.intervalo} semanas`)
  return `Folga ${[semanais.join(', '), ...outras].filter(Boolean).join(' · ')}`
}

/** Folgas por semana, em média (para a jornada semanal) */
export function folgasPorSemana(r: Pick<ScheduleRule, 'dias_folga' | 'folga_patterns'>) {
  return regrasDeFolga(r).reduce((s, x) => s + 1 / x.intervalo, 0)
}
