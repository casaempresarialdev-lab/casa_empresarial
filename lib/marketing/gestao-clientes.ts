// Gestão de clientes (Marketing) — protótipo do Rodrigo, item 3 do PDF (dez/2026).
// Contas sem import de servidor: usadas pela página (servidor) e pelas abas (client).

import { hojeIso } from './calendario'

export const TIPOS_CONTATO_PV = [
  { id: 'agradecimento', label: 'Agradecimento' },
  { id: 'pedido_avaliacao', label: 'Pedido de avaliação' },
  { id: 'oferta_recompra', label: 'Oferta de recompra' },
] as const
export type TipoContatoPv = (typeof TIPOS_CONTATO_PV)[number]['id']
export const tipoContatoPv = (id: string) => TIPOS_CONTATO_PV.find((t) => t.id === id)?.label ?? id
export const ehTipoContatoPv = (id: string): id is TipoContatoPv => TIPOS_CONTATO_PV.some((t) => t.id === id)

/** Vendas que contam como compra: confirmadas e as que já andaram depois disso */
export const STATUS_COMPRA = ['confirmado', 'em_producao', 'enviado', 'entregue'] as const
export const STATUS_VENDA_LABEL: Record<string, string> = {
  orcamento: 'Orçamento', confirmado: 'Confirmado', em_producao: 'Em produção', enviado: 'Enviado',
  entregue: 'Entregue', recusado: 'Recusado', cancelado: 'Cancelado',
}

export type SituacaoOcorrencia = 'Em atraso' | 'A receber' | 'Recebido'
export const SITUACOES: SituacaoOcorrencia[] = ['Em atraso', 'A receber', 'Recebido']
export const ACAO_OCORRENCIA: Record<SituacaoOcorrencia, string> = {
  'Em atraso': 'Cobrar o cliente', 'A receber': 'Aguardar o vencimento', Recebido: 'Nada a fazer',
}

// ------------------------------------------------------------------
// Dados que a página entrega às abas
// ------------------------------------------------------------------
export type LeadGc = {
  id: string; nome: string; etapa: string; origem: string | null; origem_outro: string | null
  interesse: string | null; data_nascimento: string | null
}
export type VendaGc = { id: string; numero: number; cliente_id: string | null; cliente: string; status: string; valor: number; data: string | null }
export type ClienteGc = { id: string; nome: string; tipo: string; nascimento: string | null }
export type OcorrenciaGc = { id: string; cliente: string; descricao: string; data: string | null; valor: number; situacao: SituacaoOcorrencia }
export type ContatoPv = {
  id: string; contact_id: string | null; cliente_nome: string; tipo: string; data: string
  feito_por: string; observacao: string | null; lembrete_chave: string | null
}
export type DataPromocional = {
  id: string; nome: string; mes: number | null; dia: number | null; semana: number | null
  dia_semana: number | null; deslocamento: number; data: string | null
}

export const pedidoTxt = (numero: number) => `Pedido #${numero}`

// ------------------------------------------------------------------
// Lembretes (contas iguais às do protótipo, com datas em UTC para não depender do fuso)
// ------------------------------------------------------------------
export type TipoLembrete = 'pc' | 'an' | 'pr'
export const TIPOS_LEMBRETE: { id: TipoLembrete; label: string }[] = [
  { id: 'pc', label: 'Contato pós-compra' },
  { id: 'an', label: 'Aniversário' },
  { id: 'pr', label: 'Data promocional' },
]
export type SituacaoLembrete = 'feito' | 'atrasado' | 'aberto'
export type Lembrete = {
  chave: string
  tipo: TipoLembrete
  quem: string
  texto: string
  /** AAAA-MM-DD */
  data: string
  dias: number
  situacao: SituacaoLembrete
  /** Contato pós-compra: cliente e dias depois da compra, para o Registrar contato já vir preenchido */
  contactId?: string | null
  diasCompra?: 7 | 30 | 90
  /** Data promocional: pode ser excluída pelo ⋮ */
  promoId?: string
}

const DIA = 864e5
const parse = (iso: string | null | undefined) => {
  const m = iso?.slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return null
  const t = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
  return t.getUTCMonth() === +m[2] - 1 ? t : null
}
const iso = (t: Date) => t.toISOString().slice(0, 10)
const soma = (t: Date, n: number) => new Date(t.getTime() + n * DIA)
const enesimo = (ano: number, mes: number, n: number, dow: number) => {
  const p = new Date(Date.UTC(ano, mes - 1, 1))
  return new Date(Date.UTC(ano, mes - 1, 1 + ((dow - p.getUTCDay() + 7) % 7) + (n - 1) * 7))
}
const noAno = (r: DataPromocional, ano: number) =>
  r.semana != null && r.dia_semana != null
    ? soma(enesimo(ano, r.mes!, r.semana, r.dia_semana), r.deslocamento || 0)
    : new Date(Date.UTC(ano, r.mes! - 1, r.dia!))

export function calcularLembretes(
  { vendas, clientes, leads, promos, feitos }: {
    vendas: VendaGc[]; clientes: ClienteGc[]; leads: LeadGc[]; promos: DataPromocional[]; feitos: Set<string>
  },
  hoje = hojeIso(),
): Lembrete[] {
  const H = parse(hoje)!
  const Y = H.getUTCFullYear()
  const limite = soma(H, -7)
  // Aniversário deste ano; se já passou há mais de 7 dias, o do ano que vem
  const aniversario = (t: Date) => {
    let a = new Date(Date.UTC(Y, t.getUTCMonth(), t.getUTCDate()))
    if (a < limite) a = new Date(Date.UTC(Y + 1, t.getUTCMonth(), t.getUTCDate()))
    return a
  }
  const R: Omit<Lembrete, 'dias' | 'situacao'>[] = []

  for (const v of vendas) {
    const t = parse(v.data)
    if (!t || !(STATUS_COMPRA as readonly string[]).includes(v.status)) continue
    for (const n of [7, 30, 90] as const) {
      R.push({ chave: `pc:${v.id}:${n}`, tipo: 'pc', quem: v.cliente, texto: `Contato ${n} dias após a compra (${pedidoTxt(v.numero)})`, data: iso(soma(t, n)), contactId: v.cliente_id, diasCompra: n })
    }
  }
  for (const c of clientes) {
    const t = parse(c.nascimento)
    if (!t) continue
    const a = aniversario(t)
    R.push({ chave: `an:c:${c.id}:${a.getUTCFullYear()}`, tipo: 'an', quem: c.nome, texto: c.tipo === 'PJ' ? 'Aniversário da empresa' : 'Aniversário do cliente', data: iso(a) })
  }
  for (const l of leads) {
    const t = parse(l.data_nascimento)
    if (!t) continue
    const a = aniversario(t)
    R.push({ chave: `an:l:${l.id}:${a.getUTCFullYear()}`, tipo: 'an', quem: l.nome, texto: 'Aniversário do lead', data: iso(a) })
  }
  for (const p of promos) {
    let t: Date | null
    if (p.data) t = parse(p.data)
    else if (p.mes && (p.dia || (p.semana != null && p.dia_semana != null))) {
      t = noAno(p, Y)
      if (t < limite) t = noAno(p, Y + 1)
    } else t = null
    if (!t) continue
    R.push({ chave: `pr:${p.id}:${t.getUTCFullYear()}`, tipo: 'pr', quem: p.nome, texto: 'Data promocional: preparar a divulgação', data: iso(t), promoId: p.id })
  }

  const H0 = H.getTime()
  return R.map((r) => {
    const feito = feitos.has(r.chave)
    const dias = Math.round((parse(r.data)!.getTime() - H0) / DIA)
    const situacao: SituacaoLembrete = feito ? 'feito' : dias < 0 ? 'atrasado' : 'aberto'
    return { ...r, dias, situacao }
  }).sort((a, b) => Number(a.situacao === 'feito') - Number(b.situacao === 'feito') || a.data.localeCompare(b.data))
}

export const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
