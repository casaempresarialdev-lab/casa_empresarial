'use server'

import { revalidatePath } from 'next/cache'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getActiveCashSession, getCashSessionSummary, dinheiroEsperado } from './queries'
import { semAcesso } from '@/lib/auth/acesso'

// O caixa aberto é o da empresa ativa aberto pelo usuário logado (cash_sessions.status = 'aberta').
// Não há mais cookie próprio do caixa nem senha para abrir (Item 8 do Rodrigo): quem já está logado
// abre o caixa na página Caixa informando operador e valor inicial.

export type PdvSaleItem = {
  product_id: string | null
  nome: string
  qtd: number
  preco_unitario: number
  subtotal: number
  tipo: 'produto' | 'servico'
}

async function getAuthUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

const valorDe = (raw: FormDataEntryValue | null) => {
  let t = String(raw ?? '').trim().replace(/^R\$\s*/, '')
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.') // 1.234,56
  return t && /^\d+(\.\d+)?$/.test(t) ? parseFloat(t) : NaN
}

function revalidarCaixa() {
  revalidatePath('/operacional/caixa')
  revalidatePath('/operacional/frente-de-caixa')
}

/** Abre o caixa: operador e valor inicial (o troco que já está na gaveta, não é receita) */
export async function openCashSessionAction(companyId: string, formData: FormData) {
  const negado = await semAcesso('operacional.frente-de-caixa', companyId)
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const operador = String(formData.get('operador') ?? '').trim()
  if (!operador) return { error: 'Informe o operador.' }
  const rawInicial = String(formData.get('valor_inicial') ?? '').trim()
  const valorInicial = rawInicial ? valorDe(rawInicial) : 0
  if (!isFinite(valorInicial) || valorInicial < 0) return { error: 'Informe um valor inicial válido (zero ou mais).' }

  if (await getActiveCashSession(companyId, user.id)) return { error: 'Você já tem um caixa aberto.' }

  const admin = createAdminClient()
  const { error } = await admin.from('cash_sessions').insert({
    company_id: companyId,
    opened_by: user.id,
    operador,
    saldo_abertura: parseFloat(valorInicial.toFixed(2)),
    status: 'aberta',
  })
  if (error) return { error: error.message }

  revalidarCaixa()
  return { success: true }
}

/**
 * Fecha o caixa. A diferença entre o dinheiro contado e o esperado (abertura + vendas em
 * dinheiro + entradas - saídas de dinheiro) vira lançamento automático no financeiro: quebra
 * (faltou) é um pagamento, sobra (passou) é um recebimento. Sem diferença, nenhum lançamento.
 */
export async function closeCashSessionAction(companyId: string, formData: FormData) {
  const negado = await semAcesso('operacional.frente-de-caixa', companyId)
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const contado = valorDe(formData.get('contado'))
  if (!isFinite(contado) || contado < 0) return { error: 'Informe o dinheiro contado na gaveta.' }
  const observacao = String(formData.get('observacao') ?? '').trim()

  const session = await getActiveCashSession(companyId, user.id)
  if (!session) return { error: 'Nenhum caixa aberto.' }

  const summary = await getCashSessionSummary(session.id)
  const diferenca = parseFloat((contado - dinheiroEsperado(session, summary)).toFixed(2))

  const admin = createAdminClient()
  let transactionId: string | null = null
  if (diferenca !== 0) {
    const { data: lancamento } = await admin
      .from('transactions')
      .insert({
        company_id: session.company_id,
        tipo: diferenca < 0 ? 'pagamento' : 'recebimento',
        descricao: diferenca < 0 ? 'Quebra de caixa' : 'Sobra de caixa',
        valor: Math.abs(diferenca),
        data_competencia: new Date().toISOString().slice(0, 10),
        status: 'pago',
        data_pagamento: new Date().toISOString().slice(0, 10),
        recorrente: false,
      })
      .select('id')
      .single()
    transactionId = lancamento?.id ?? null
  }

  const { error } = await admin
    .from('cash_sessions')
    .update({
      closed_at: new Date().toISOString(),
      saldo_fechamento: contado,
      status: 'fechada',
      observacao: observacao || null,
      diferenca,
      transaction_id: transactionId,
    })
    .eq('id', session.id)

  if (error) return { error: error.message }

  revalidarCaixa()
  revalidatePath('/financeiro/fluxo-de-caixa')
  return { success: true, diferenca }
}

/** Saída de dinheiro (sangria) ou entrada de dinheiro (suprimento) com o caixa aberto */
export async function registrarMovimentoCaixaAction(companyId: string, tipo: 'sangria' | 'suprimento', formData: FormData) {
  const negado = await semAcesso('operacional.frente-de-caixa', companyId)
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const valor = valorDe(formData.get('valor'))
  if (!isFinite(valor) || valor <= 0) return { error: 'Informe um valor maior que zero.' }
  const motivo = String(formData.get('motivo') ?? '').trim()
  if (!motivo) return { error: 'Informe o motivo.' }

  const session = await getActiveCashSession(companyId, user.id)
  if (!session) return { error: 'Nenhum caixa aberto.' }

  const admin = createAdminClient()
  const { error } = await admin.from('cash_movements').insert({
    cash_session_id: session.id,
    company_id: companyId,
    tipo,
    valor: parseFloat(valor.toFixed(2)),
    motivo,
    created_by: user.id,
  })
  if (error) return { error: error.message }

  revalidarCaixa()
  return { success: true }
}

export async function createPdvSaleAction(companyId: string, formData: FormData) {
  const negado = await semAcesso('operacional.frente-de-caixa', companyId)
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const session = await getActiveCashSession(companyId, user.id)
  if (!session) return { error: 'Nenhum caixa aberto.' }

  const admin = createAdminClient()

  const itensRaw = formData.get('itens') as string
  const itens: PdvSaleItem[] = itensRaw ? JSON.parse(itensRaw) : []
  if (itens.length === 0) return { error: 'Carrinho vazio.' }

  const descontoRaw = formData.get('desconto') as string
  const desconto = descontoRaw ? parseFloat(descontoRaw.replace(',', '.')) || 0 : 0
  const formaPagamento = formData.get('forma_pagamento') as string
  if (!formaPagamento) return { error: 'Selecione a forma de pagamento.' }

  const trocoRaw = formData.get('troco') as string
  const troco = trocoRaw ? parseFloat(trocoRaw.replace(',', '.')) || 0 : 0

  const clienteNome = (formData.get('cliente_nome') as string) || null

  // Valida estoque suficiente para os itens do tipo "produto"
  const produtoItens = itens.filter(i => i.tipo === 'produto' && i.product_id)
  const estoqueMap = new Map<string, { id: string; nome: string; estoque_atual: number }>()
  if (produtoItens.length > 0) {
    const ids = produtoItens.map(i => i.product_id as string)
    const { data: produtos } = await admin
      .from('products')
      .select('id, nome, estoque_atual')
      .in('id', ids)

    for (const p of produtos ?? []) estoqueMap.set(p.id, p)
    for (const item of produtoItens) {
      const p = estoqueMap.get(item.product_id as string)
      if (p && item.qtd > p.estoque_atual) {
        return { error: `Estoque insuficiente de "${p.nome}" (disponível: ${p.estoque_atual}).` }
      }
    }
  }

  const subtotal = itens.reduce((sum, i) => sum + i.subtotal, 0)
  const total = parseFloat(Math.max(0, subtotal - desconto).toFixed(2))

  const { error } = await admin.from('pdv_sales').insert({
    company_id: companyId,
    cash_session_id: session.id,
    cliente_nome: clienteNome,
    itens,
    subtotal,
    desconto,
    total,
    forma_pagamento: formaPagamento,
    troco,
  })

  if (error) return { error: error.message }

  // Baixa de estoque — só itens do tipo "produto"
  for (const item of produtoItens) {
    const p = estoqueMap.get(item.product_id as string)
    if (!p) continue
    await admin
      .from('products')
      .update({ estoque_atual: p.estoque_atual - item.qtd })
      .eq('id', item.product_id as string)
  }

  // Lançamento no financeiro — venda no PDV já é recebida na hora
  if (total > 0) {
    await admin.from('transactions').insert({
      company_id: companyId,
      tipo: 'recebimento',
      descricao: `Venda PDV${clienteNome ? ` — ${clienteNome}` : ''}`,
      valor: total,
      data_competencia: new Date().toISOString().slice(0, 10),
      status: 'pago',
      data_pagamento: new Date().toISOString().slice(0, 10),
      recorrente: 'false',
    })
  }

  revalidarCaixa()
  revalidatePath('/operacional/produtos')
  revalidatePath('/financeiro/fluxo-de-caixa')
  return { success: true, total, troco }
}
