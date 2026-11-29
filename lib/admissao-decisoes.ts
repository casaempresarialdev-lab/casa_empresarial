// Decisões tomadas ao finalizar a admissão: o contrato de experiência (CLT) e se a pessoa registra ponto.
// O acesso ao sistema não é uma escolha: toda pessoa admitida recebe o convite com o perfil Funcionário.
// Usado na tela e no servidor.

/** Contrato de experiência (CLT, art. 445): até 90 dias no total, prorrogável uma única vez */
export const EXPERIENCIA_MAX_DIAS = 90

export type DecisoesAdmissao = {
  /** Fim do 1º período de experiência (só CLT); sem ele, a pessoa entra sem contrato de experiência */
  fim1: string | null
  /** Fim da prorrogação (2º período) */
  fim2: string | null
  /** Só quem não é PJ/autônomo */
  registraPonto: boolean
}

const DATA = /^\d{4}-\d{2}-\d{2}$/
const dias = (de: string, ate: string) => Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86400000) + 1

/** Dias do contrato (contando o dia da admissão) até a data */
export const diasDeExperiencia = (dataAdmissao: string, ate: string) => (DATA.test(dataAdmissao) && DATA.test(ate) ? dias(dataAdmissao, ate) : 0)

/** Confere as datas da experiência; devolve a mensagem do problema ou null */
export function conferirExperiencia(dataAdmissao: string, fim1: string | null, fim2: string | null) {
  if (fim2 && !fim1) return 'Para a prorrogação, informe também o 1º período.'
  if (fim1 && !DATA.test(fim1)) return 'Informe a data do fim do 1º período.'
  if (fim2 && !DATA.test(fim2)) return 'Informe a data do fim da prorrogação.'
  if (!fim1) return null
  if (fim1 < dataAdmissao) return 'O 1º período precisa terminar depois da admissão.'
  if (fim2 && fim2 <= fim1) return 'A prorrogação precisa terminar depois do 1º período.'
  if (diasDeExperiencia(dataAdmissao, fim2 ?? fim1) > EXPERIENCIA_MAX_DIAS) return `A experiência pode ter no máximo ${EXPERIENCIA_MAX_DIAS} dias no total.`
  return null
}

/** Lê e confere as decisões ("fim_experiencia_1", "fim_experiencia_2" e "registra_ponto": "sim" | "nao") */
export function lerDecisoes(get: (k: string) => unknown, tipo: { clt: boolean; pj: boolean }, dataAdmissao: string): { decisoes: DecisoesAdmissao } | { error: string } {
  const texto = (k: string) => { const v = String(get(k) ?? '').trim(); return v || null }
  const fim1 = tipo.clt ? texto('fim_experiencia_1') : null
  const fim2 = tipo.clt ? texto('fim_experiencia_2') : null
  const erro = tipo.clt ? conferirExperiencia(dataAdmissao, fim1, fim2) : null
  if (erro) return { error: erro }
  const ponto = get('registra_ponto')
  if (!tipo.pj && ponto !== 'sim' && ponto !== 'nao') return { error: 'Informe se a pessoa vai registrar o ponto.' }
  return { decisoes: { fim1, fim2, registraPonto: !tipo.pj && ponto === 'sim' } }
}

/** Texto para o histórico */
export function resumoDecisoes(d: DecisoesAdmissao, dataAdmissao: string, tipo: { clt: boolean; pj: boolean }) {
  const fmt = (x: string) => x.split('-').reverse().join('/')
  const partes: string[] = []
  if (tipo.clt) {
    partes.push(d.fim1
      ? `Experiência: 1º período até ${fmt(d.fim1)} (${diasDeExperiencia(dataAdmissao, d.fim1)} dias)${d.fim2 ? `, prorrogação até ${fmt(d.fim2)} (${diasDeExperiencia(dataAdmissao, d.fim2)} dias no total)` : ', sem prorrogação'}.`
      : 'Sem contrato de experiência.')
  }
  if (!tipo.pj) partes.push(d.registraPonto ? 'Registra ponto.' : 'Não registra ponto.')
  return partes.join(' ')
}
