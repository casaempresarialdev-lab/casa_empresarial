'use client'

import { useRouter } from 'next/navigation'
import type { TransactionRow } from '../queries'

function formatCurrency(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

const MESES_ABREV = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

function formatData(dateStr: string) {
  const [, m, d] = dateStr.split('-').map(Number)
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`
}

// Data que ordena e aparece na linha: paga, se já realizou; senão a prevista
function dataExibida(tx: TransactionRow): string {
  return tx.data_pagamento ?? tx.data_vencimento ?? tx.data_competencia
}

const STATUS_LABEL: Record<TransactionRow['status'], { texto: string; fundo: string; cor: string }> = {
  pendente: { texto: 'Previsto', fundo: '#FEF3C7', cor: '#B45309' },
  pago: { texto: 'Realizado', fundo: '#DCFCE7', cor: '#15803D' },
  conciliado: { texto: 'Realizado', fundo: '#DCFCE7', cor: '#15803D' },
  cancelado: { texto: 'Cancelado', fundo: '#FEE2E2', cor: '#B91C1C' },
}

function Selo({ texto, fundo, cor }: { texto: string; fundo: string; cor: string }) {
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap" style={{ backgroundColor: fundo, color: cor }}>{texto}</span>
}

interface Props {
  transactions: TransactionRow[]
  saldoInicial: number
  mes: number
  ano: number
}

// Visão "Detalhado" do Fluxo de Caixa: ledger corrido (Status/Data/Descrição/Valor/Saldo), igual ao extrato de uma conta.
// Clicar numa linha abre a página do lançamento (editar/excluir/marcar como pago ficam lá).
export function GridDetalhado({ transactions, saldoInicial, mes, ano }: Props) {
  const router = useRouter()

  const ordenadas = [...transactions].sort((a, b) => {
    const da = dataExibida(a)
    const db = dataExibida(b)
    return da === db ? a.created_at.localeCompare(b.created_at) : da.localeCompare(db)
  })

  let saldoCorrido = saldoInicial
  const linhas = ordenadas.map((tx) => {
    const settled = tx.status === 'pago' || tx.status === 'conciliado'
    if (settled) saldoCorrido += tx.tipo === 'recebimento' ? tx.valor : -tx.valor
    return { tx, saldo: settled ? saldoCorrido : null }
  })

  return (
    <div className="app-card overflow-hidden">
      <table className="w-full text-sm">
        <thead style={{ backgroundColor: 'var(--color-bg-surface)' }}>
          <tr>
            <th className="text-left px-4 py-2.5 font-medium w-28" style={{ color: 'var(--color-text-secondary)' }}>Status</th>
            <th className="text-left px-4 py-2.5 font-medium w-20" style={{ color: 'var(--color-text-secondary)' }}>Data</th>
            <th className="text-left px-4 py-2.5 font-medium" style={{ color: 'var(--color-text-secondary)' }}>Descrição</th>
            <th className="text-right px-4 py-2.5 font-medium w-32" style={{ color: 'var(--color-text-secondary)' }}>Valor</th>
            <th className="text-right px-4 py-2.5 font-medium w-32" style={{ color: 'var(--color-text-secondary)' }}>Saldo</th>
          </tr>
        </thead>
        <tbody>
          <tr style={{ backgroundColor: 'var(--color-bg-surface)' }}>
            <td colSpan={4} className="px-4 py-2.5 text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>
              Saldo no início de {MESES_ABREV[mes - 1]}/{ano}
            </td>
            <td className="px-4 py-2.5 text-sm font-bold text-right tabular-nums" style={{ color: 'var(--color-text-primary)' }}>
              {formatCurrency(saldoInicial)}
            </td>
          </tr>

          {linhas.length === 0 && (
            <tr>
              <td colSpan={5} className="px-4 py-10 text-center text-sm" style={{ color: 'var(--color-text-muted)' }}>
                Nenhum lançamento neste período.
              </td>
            </tr>
          )}

          {linhas.map(({ tx, saldo }) => {
            const isRec = tx.tipo === 'recebimento'
            const conta = tx.conta?.banco ?? tx.cartao?.nome ?? null
            const detalhe = [
              tx.categoria && `${tx.categoria.icone ?? ''} ${tx.categoria.nome}`,
              tx.contato?.nome,
              conta,
            ].filter(Boolean).join(' · ')

            return (
              <tr
                key={tx.id}
                className="border-t cursor-pointer transition-colors hover:bg-gray-50/70"
                style={{ borderColor: 'var(--color-bg-surface)' }}
                onClick={() => router.push(`/financeiro/fluxo-de-caixa/${tx.id}`)}
              >
                <td className="px-4 py-2.5"><Selo {...STATUS_LABEL[tx.status]} /></td>
                <td className="px-4 py-2.5 whitespace-nowrap" style={{ color: 'var(--color-text-secondary)' }}>{formatData(dataExibida(tx))}</td>
                <td className="px-4 py-2.5 min-w-0">
                  <span className="font-medium" style={{ color: 'var(--color-text-primary)' }}>{tx.descricao}</span>
                  {detalhe && <span className="block text-xs truncate" style={{ color: 'var(--color-text-muted)' }}>{detalhe}</span>}
                </td>
                <td className="px-4 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap" style={{ color: isRec ? '#15803D' : '#B91C1C' }}>
                  {isRec ? '+ ' : '− '}{formatCurrency(tx.valor)}
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap" style={{ color: 'var(--color-text-primary)' }}>
                  {saldo === null ? '—' : formatCurrency(saldo)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
