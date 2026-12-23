import { createAdminClient } from '@/lib/supabase/server'
import { fetchAll } from '@/lib/supabase/fetch-all'

export type RateioFrente = {
  cost_center_id: string
  percentual: number
  nome: string
}

export type TransactionRow = {
  id: string
  company_id: string
  descricao: string
  tipo: 'pagamento' | 'recebimento'
  valor: number
  data_competencia: string
  data_vencimento: string | null
  data_pagamento: string | null
  status: 'pendente' | 'pago' | 'cancelado' | 'conciliado'
  detalhes: string | null
  categoria_id: string | null
  account_id: string | null
  card_id: string | null
  contact_id: string | null
  recorrente: boolean
  recorrencia_tipo: string | null
  recorrencia_fim: string | null
  recorrencia_total: number | null
  parcela_numero: number | null
  parcela_total: number | null
  parent_id: string | null
  created_at: string
  // joins
  categoria: { nome: string; cor: string | null; icone: string | null } | null
  contato: { nome: string } | null
  conta: { banco: string } | null
  cartao: { nome: string } | null
  rateios: RateioFrente[]
}

const SELECT = `
  *,
  categoria:categoria_id (nome, cor, icone),
  contato:contact_id (nome),
  conta:account_id (banco),
  cartao:card_id (nome),
  rateios:transaction_rateios (cost_center_id, percentual, cost_center:cost_centers(nome))
`

function normalizarRateios(row: { rateios?: unknown }): RateioFrente[] {
  const lista = (row.rateios ?? []) as Array<{ cost_center_id: string; percentual: number; cost_center: { nome: string } | null }>
  return lista.map((r) => ({ cost_center_id: r.cost_center_id, percentual: r.percentual, nome: r.cost_center?.nome ?? '—' }))
}

export async function getTransactionsByPeriod(
  companyId: string,
  startDate: string,
  endDate: string,
  contaId?: string,
): Promise<TransactionRow[]> {
  const admin = createAdminClient()
  let query = admin
    .from('transactions')
    .select(SELECT)
    .eq('company_id', companyId)
    .gte('data_competencia', startDate)
    .lte('data_competencia', endDate)
    .order('data_vencimento', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: true })

  if (contaId) query = query.eq('account_id', contaId)

  const { data, error } = await query
  if (error) throw error
  return (data ?? []).map((row) => ({ ...row, rateios: normalizarRateios(row) })) as unknown as TransactionRow[]
}

/**
 * Saldo acumulado até a véspera de `startDate`: ponto de partida da coluna "Saldo" do ledger.
 * "Todas as contas" (sem `contaId`) soma todo mundo, inclusive lançamento sem conta vinculada
 * (ex.: venda do PDV) — é a mesma leitura do card "Saldo Previsto" já existente, só que corrido
 * no tempo. Com `contaId`, vira conciliação de verdade: só saldo_inicial + lançamentos daquela
 * conta, igual a getAccountBalances/DFC.
 */
export async function getSaldoInicialFluxo(
  companyId: string,
  startDate: string,
  contaId?: string,
): Promise<number> {
  const admin = createAdminClient()

  let contasQuery = admin.from('bank_accounts').select('saldo_inicial').eq('company_id', companyId).eq('ativo', true)
  if (contaId) contasQuery = contasQuery.eq('id', contaId)
  const contasRes = await contasQuery
  if (contasRes.error) throw contasRes.error

  let saldo = (contasRes.data ?? []).reduce((s, c) => s + Number(c.saldo_inicial ?? 0), 0)

  const txRows = await fetchAll((from, to) => {
    let q = admin
      .from('transactions')
      .select('tipo, valor')
      .eq('company_id', companyId)
      .in('status', ['pago', 'conciliado'])
      .lt('data_pagamento', startDate)
      .order('id')
      .range(from, to)
    if (contaId) q = q.eq('account_id', contaId)
    return q
  })

  for (const tx of txRows) {
    saldo += tx.tipo === 'recebimento' ? Number(tx.valor) : -Number(tx.valor)
  }

  return saldo
}

export async function getTransactionById(companyId: string, id: string): Promise<TransactionRow | null> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('transactions')
    .select(SELECT)
    .eq('company_id', companyId)
    .eq('id', id)
    .maybeSingle()

  if (error) throw error
  if (!data) return null
  return { ...data, rateios: normalizarRateios(data) } as unknown as TransactionRow
}

export async function getAllTransactions(
  companyId: string,
  tipo?: 'pagamento' | 'recebimento',
): Promise<TransactionRow[]> {
  const admin = createAdminClient()
  let query = admin
    .from('transactions')
    .select(SELECT)
    .eq('company_id', companyId)
    .order('data_vencimento', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })

  if (tipo) query = query.eq('tipo', tipo)

  const { data, error } = await query
  if (error) throw error
  return (data ?? []).map((row) => ({ ...row, rateios: normalizarRateios(row) })) as unknown as TransactionRow[]
}

export type PaymentRequest = {
  id: string
  tipo: 'pagamento' | 'recebimento'
  descricao: string
  valor: number
  data_desejada: string | null
  solicitante_nome: string
  solicitante_contato: string | null
  observacao: string | null
  created_at: string
}

export async function getPaymentRequests(companyId: string, tipo: 'pagamento' | 'recebimento'): Promise<PaymentRequest[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('payment_requests')
    .select('id, tipo, descricao, valor, data_desejada, solicitante_nome, solicitante_contato, observacao, created_at')
    .eq('company_id', companyId)
    .eq('tipo', tipo)
    .eq('status', 'pendente')
    .order('created_at', { ascending: true })

  if (error) throw error
  return (data ?? []) as PaymentRequest[]
}

export async function getSolicitacaoToken(companyId: string): Promise<string | null> {
  const admin = createAdminClient()
  const { data, error } = await admin.from('companies').select('solicitacao_token').eq('id', companyId).single()
  if (error) throw error
  return data?.solicitacao_token ?? null
}
