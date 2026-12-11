import { calcularFolha } from '@/lib/folha/calculo'
import { montarFolha } from './queries'

/** Custo de uma pessoa no mês: o que as telas de Encargos e Benefícios mostram */
export type CustoPessoaMes = {
  id: string
  nome: string
  cargo: string | null
  /** Remuneração do mês (base do INSS e do FGTS): salário proporcional, extras, férias e faltas */
  remuneracao: number
  fgts: number
  outrosEncargos: number
  /** Cada benefício no mês, pelos dias trabalhados */
  beneficios: { nome: string; oferecido: number; desconto: number }[]
  /** Benefícios menos o desconto do colaborador */
  custoBeneficios: number
  custoTotal: number
}

export type CustosDoMes = {
  mesAno: string
  /** Folha fechada: valores congelados no fechamento; aberta: estimativa com a equipe e o ponto de agora */
  fechada: boolean
  pessoas: CustoPessoaMes[]
}

/**
 * Encargos e benefícios de um mês, do mesmo cálculo da Folha de Pagamento:
 * os números batem com a folha daquele mês (benefício por dia usa os dias trabalhados no mês).
 */
export async function getCustosDoMes(companyId: string, mesAno: string): Promise<CustosDoMes> {
  const folha = await montarFolha(companyId, mesAno)
  return {
    mesAno,
    fechada: folha.fechada,
    pessoas: folha.linhas.map((l) => {
      const r = calcularFolha(l.insumos, l.ponto, l.ajustes)
      return {
        id: l.employee.id,
        nome: l.employee.nome,
        cargo: l.employee.cargo,
        remuneracao: r.baseInss,
        fgts: r.fgts,
        outrosEncargos: r.outrosEncargos,
        beneficios: r.beneficios.map((b) => ({ nome: b.nome, oferecido: b.oferecido, desconto: b.desconto })),
        custoBeneficios: r.custoBeneficios,
        custoTotal: r.custoTotal,
      }
    }),
  }
}

/** ?mes=MM&ano=AAAA, como na Folha; sem eles, o mês atual */
export function mesAnoDosParams(params: { mes?: string; ano?: string }) {
  const [anoAtual, mesAtual] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date()).split('-')
  const mes = /^\d{1,2}$/.test(params.mes ?? '') && Number(params.mes) >= 1 && Number(params.mes) <= 12 ? params.mes!.padStart(2, '0') : mesAtual
  const ano = /^\d{4}$/.test(params.ano ?? '') ? params.ano! : anoAtual
  return `${ano}-${mes}`
}
