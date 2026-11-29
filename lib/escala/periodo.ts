// Período do quadro de folgas: sempre um mês. As datas são "AAAA-MM-DD".

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

const paraData = (iso: string) => {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d))
}
const paraIso = (d: Date) => d.toISOString().slice(0, 10)

export function somarDias(iso: string, dias: number): string {
  const d = paraData(iso)
  d.setUTCDate(d.getUTCDate() + dias)
  return paraIso(d)
}

export type Periodo = {
  inicio: string
  fim: string
  /** Uma data dentro do mês anterior e uma dentro do próximo */
  anterior: string
  proximo: string
  rotulo: string
}

/** A semana (segunda a domingo) que contém a data */
export function periodoDaSemana(dataIso: string): Periodo {
  const dow = paraData(dataIso).getUTCDay()
  const inicio = somarDias(dataIso, -((dow + 6) % 7))
  const fim = somarDias(inicio, 6)
  const dm = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}`
  return { inicio, fim, anterior: somarDias(inicio, -7), proximo: somarDias(inicio, 7), rotulo: `${dm(inicio)} a ${dm(fim)}/${fim.slice(0, 4)}` }
}

export type Visao = 'mes' | 'semana'
export const periodoDa = (visao: Visao, dataIso: string, diaCorte?: number | null) => (visao === 'semana' ? periodoDaSemana(dataIso) : periodoDoMes(dataIso, diaCorte))

/**
 * O mês (competência) que contém a data. Com dia de corte (Configurações → Folha), a competência vai do dia
 * seguinte ao corte no mês anterior até o dia do corte: com corte 20, novembro é de 21/10 a 20/11.
 */
export function periodoDoMes(dataIso: string, diaCorte?: number | null): Periodo {
  if (diaCorte) return periodoDaCompetencia(competenciaDe(dataIso, diaCorte), diaCorte)
  const d = paraData(dataIso)
  const inicio = paraIso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)))
  const fim = paraIso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)))
  return { inicio, fim, anterior: somarDias(inicio, -1), proximo: somarDias(fim, 1), rotulo: `${MESES[d.getUTCMonth()]} ${d.getUTCFullYear()}` }
}

/** Competência ("AAAA-MM") a que a data pertence: depois do dia de corte, já é a do mês seguinte */
export function competenciaDe(dataIso: string, diaCorte?: number | null) {
  const d = paraData(dataIso)
  const passou = !!diaCorte && d.getUTCDate() > diaCorte
  const c = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + (passou ? 1 : 0), 1))
  return paraIso(c).slice(0, 7)
}

/** Período da competência "AAAA-MM": o mês cheio ou, com corte, do dia seguinte ao corte no mês anterior até o corte */
export function periodoDaCompetencia(mesAno: string, diaCorte?: number | null): Periodo {
  const [a, m] = mesAno.split('-').map(Number)
  const rotulo = `${MESES[m - 1]} ${a}`
  if (!diaCorte) {
    const inicio = `${mesAno}-01`
    const fim = paraIso(new Date(Date.UTC(a, m, 0)))
    return { inicio, fim, anterior: somarDias(inicio, -1), proximo: somarDias(fim, 1), rotulo }
  }
  const dia = String(diaCorte).padStart(2, '0')
  const anterior = paraIso(new Date(Date.UTC(a, m - 2, 1))).slice(0, 7)
  const inicio = somarDias(`${anterior}-${dia}`, 1)
  const fim = `${mesAno}-${dia}`
  return { inicio, fim, anterior: somarDias(inicio, -1), proximo: somarDias(fim, 1), rotulo }
}

/** Dias do período, em ordem */
export function diasDoPeriodo(inicio: string, fim: string) {
  const dias: string[] = []
  for (let d = inicio; d <= fim; d = somarDias(d, 1)) dias.push(d)
  return dias
}

/** "21/10 a 20/11": mostrado junto do mês quando há dia de corte */
export const intervaloCurto = (p: Pick<Periodo, 'inicio' | 'fim'>) => `${p.inicio.slice(8)}/${p.inicio.slice(5, 7)} a ${p.fim.slice(8)}/${p.fim.slice(5, 7)}`
