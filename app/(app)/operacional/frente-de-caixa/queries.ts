import { createAdminClient } from '@/lib/supabase/server'

export type CashSession = {
  id: string
  company_id: string
  opened_by: string
  operador: string | null
  opened_at: string
  closed_at: string | null
  saldo_abertura: number
  saldo_fechamento: number | null
  status: 'aberta' | 'fechada'
  observacao: string | null
  diferenca: number | null
  transaction_id: string | null
}

export type CashMovement = {
  id: string
  cash_session_id: string
  tipo: 'sangria' | 'suprimento'
  valor: number
  motivo: string
  created_at: string
}

export type PdvProduct = {
  id: string
  nome: string
  sku: string | null
  codigo_barras: string | null
  categoria: string | null
  tipo: 'produto' | 'servico'
  preco_venda: number | null
  estoque_atual: number
  unidade_medida: string
}

export async function getActiveCashSession(companyId: string, userId: string): Promise<CashSession | null> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('cash_sessions')
    .select('*')
    .eq('company_id', companyId)
    .eq('opened_by', userId)
    .eq('status', 'aberta')
    .order('opened_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) return null
  return data as CashSession | null
}

export async function getCashSessionById(cashSessionId: string): Promise<CashSession | null> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('cash_sessions')
    .select('*')
    .eq('id', cashSessionId)
    .maybeSingle()

  if (error) return null
  return data as CashSession | null
}

export async function getProductsForPDV(companyId: string): Promise<PdvProduct[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('products')
    .select('id, nome, sku, codigo_barras, categoria, tipo, preco_venda, estoque_atual, unidade_medida')
    .eq('company_id', companyId)
    .eq('ativo', true)
    .order('nome', { ascending: true })

  if (error) return []
  return (data ?? []) as PdvProduct[]
}

export type CashSessionSummary = {
  totalPorFormaPagamento: Record<string, number>
  qtdPorFormaPagamento: Record<string, number>
  totalGeral: number
  qtdVendas: number
  totalSangrias: number
  totalSuprimentos: number
  movimentos: CashMovement[]
}

export async function getCashSessionSummary(cashSessionId: string): Promise<CashSessionSummary> {
  const admin = createAdminClient()
  const [{ data, error }, { data: movData }] = await Promise.all([
    admin.from('pdv_sales').select('total, forma_pagamento').eq('cash_session_id', cashSessionId),
    admin.from('cash_movements').select('*').eq('cash_session_id', cashSessionId).order('created_at', { ascending: false }),
  ])

  const vendas = (data ?? []) as { total: number; forma_pagamento: string }[]
  const totalPorFormaPagamento: Record<string, number> = {}
  const qtdPorFormaPagamento: Record<string, number> = {}
  let totalGeral = 0

  if (!error) {
    for (const v of vendas) {
      totalPorFormaPagamento[v.forma_pagamento] = (totalPorFormaPagamento[v.forma_pagamento] ?? 0) + v.total
      qtdPorFormaPagamento[v.forma_pagamento] = (qtdPorFormaPagamento[v.forma_pagamento] ?? 0) + 1
      totalGeral += v.total
    }
  }

  const movimentos = (movData ?? []) as CashMovement[]
  const totalSangrias = movimentos.filter((m) => m.tipo === 'sangria').reduce((s, m) => s + m.valor, 0)
  const totalSuprimentos = movimentos.filter((m) => m.tipo === 'suprimento').reduce((s, m) => s + m.valor, 0)

  return { totalPorFormaPagamento, qtdPorFormaPagamento, totalGeral, qtdVendas: vendas.length, totalSangrias, totalSuprimentos, movimentos }
}

export type CashSessionHistorico = CashSession & {
  abertoPor: string
  totalVendas: number
  totalSangrias: number
  totalSuprimentos: number
}

/** Dinheiro que deveria estar na gaveta: inicial + vendas em dinheiro + entradas − saídas de dinheiro */
export function dinheiroEsperado(session: CashSession, summary: CashSessionSummary) {
  return parseFloat((session.saldo_abertura + (summary.totalPorFormaPagamento['dinheiro'] ?? 0) + summary.totalSuprimentos - summary.totalSangrias).toFixed(2))
}

/** Histórico de sessões de caixa (abertas e fechadas) da empresa, para a página Caixa */
export async function getCashSessionsHistory(companyId: string): Promise<CashSessionHistorico[]> {
  const admin = createAdminClient()
  const { data: sessions } = await admin
    .from('cash_sessions')
    .select('*')
    .eq('company_id', companyId)
    .order('opened_at', { ascending: false })
    .limit(200)
  const list = (sessions ?? []) as CashSession[]
  if (!list.length) return []

  const ids = list.map((s) => s.id)
  const [{ data: vendas }, { data: movimentos }, { data: perfis }] = await Promise.all([
    admin.from('pdv_sales').select('cash_session_id, total').in('cash_session_id', ids),
    admin.from('cash_movements').select('cash_session_id, tipo, valor').in('cash_session_id', ids),
    admin.from('profiles').select('id, name').in('id', [...new Set(list.map((s) => s.opened_by))]),
  ])

  const nomePorId = new Map((perfis ?? []).map((p) => [p.id as string, (p.name as string) || 'Usuário']))
  const vendasPorSessao = new Map<string, number>()
  for (const v of vendas ?? []) vendasPorSessao.set(v.cash_session_id, (vendasPorSessao.get(v.cash_session_id) ?? 0) + v.total)
  const sangriasPorSessao = new Map<string, number>()
  const suprimentosPorSessao = new Map<string, number>()
  for (const m of movimentos ?? []) {
    const mapa = m.tipo === 'sangria' ? sangriasPorSessao : suprimentosPorSessao
    mapa.set(m.cash_session_id, (mapa.get(m.cash_session_id) ?? 0) + m.valor)
  }

  return list.map((s) => ({
    ...s,
    abertoPor: nomePorId.get(s.opened_by) ?? 'Usuário',
    totalVendas: vendasPorSessao.get(s.id) ?? 0,
    totalSangrias: sangriasPorSessao.get(s.id) ?? 0,
    totalSuprimentos: suprimentosPorSessao.get(s.id) ?? 0,
  }))
}
