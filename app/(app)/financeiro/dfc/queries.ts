import { createAdminClient } from '@/lib/supabase/server'
import { fetchAll } from '@/lib/supabase/fetch-all'

export type DFCLinha = {
  categoria_id: string
  categoria_nome: string
  categoria_icone: string | null
  total: number
}

export type DFCData = {
  entradas: DFCLinha[]
  saidas: DFCLinha[]
  entradas_sem_categoria: number
  saidas_sem_categoria: number
  saldo_inicial: number
  saldo_final: number
}

const SETTLED = ['pago', 'conciliado']

/**
 * DFC em regime de caixa: usa data_pagamento (não data_competencia) e só considera
 * lançamentos ligados a conta bancária (account_id), igual a getAccountBalances — cartão
 * só vira caixa quando a fatura é paga a partir de uma conta.
 */
export async function getDFCData(
  companyId: string,
  startDate: string,
  endDate: string,
  frenteId?: string,
): Promise<DFCData> {
  const admin = createAdminClient()

  const [contasRes, txRows] = await Promise.all([
    admin.from('bank_accounts').select('saldo_inicial').eq('company_id', companyId).eq('ativo', true),
    fetchAll((from, to) =>
      admin
        .from('transactions')
        .select(`
          tipo,
          valor,
          data_pagamento,
          categoria:categoria_id (id, nome, icone),
          rateios:transaction_rateios (cost_center_id, percentual)
        `)
        .eq('company_id', companyId)
        .in('status', SETTLED)
        .not('account_id', 'is', null)
        .not('data_pagamento', 'is', null)
        .lte('data_pagamento', endDate)
        .order('id')
        .range(from, to),
    ),
  ])

  if (contasRes.error) throw contasRes.error

  let saldoInicial = (contasRes.data ?? []).reduce((s, c) => s + Number(c.saldo_inicial ?? 0), 0)

  const entradasMap = new Map<string, DFCLinha>()
  const saidasMap = new Map<string, DFCLinha>()
  let entradasSemCategoria = 0
  let saidasSemCategoria = 0
  let movimentoPeriodo = 0

  for (const tx of txRows) {
    const cat = tx.categoria as unknown as { id: string; nome: string; icone: string | null } | null
    const rateios = tx.rateios as unknown as { cost_center_id: string; percentual: number }[]
    const dataPg = tx.data_pagamento as string

    let valor = tx.valor as number
    if (frenteId) {
      const r = rateios.find((r) => r.cost_center_id === frenteId)
      if (!r) continue // transação não rateada pra essa frente — fora da visão por frente
      valor = valor * (r.percentual / 100)
    }

    const sinal = tx.tipo === 'recebimento' ? 1 : -1

    if (dataPg < startDate) {
      saldoInicial += valor * sinal
      continue
    }

    movimentoPeriodo += valor * sinal

    if (!cat) {
      if (tx.tipo === 'recebimento') entradasSemCategoria += valor
      else saidasSemCategoria += valor
      continue
    }

    const map = tx.tipo === 'recebimento' ? entradasMap : saidasMap
    const existing = map.get(cat.id)
    if (existing) {
      existing.total += valor
    } else {
      map.set(cat.id, { categoria_id: cat.id, categoria_nome: cat.nome, categoria_icone: cat.icone, total: valor })
    }
  }

  return {
    entradas:               Array.from(entradasMap.values()),
    saidas:                 Array.from(saidasMap.values()),
    entradas_sem_categoria: entradasSemCategoria,
    saidas_sem_categoria:   saidasSemCategoria,
    saldo_inicial:          saldoInicial,
    saldo_final:            saldoInicial + movimentoPeriodo,
  }
}
