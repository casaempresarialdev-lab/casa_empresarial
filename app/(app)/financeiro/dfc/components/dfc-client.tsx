'use client'

import { useRouter } from 'next/navigation'
import type { DFCData, DFCLinha } from '../queries'
import type { CostCenter } from '../../centro-de-custo/queries'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { SummaryCard } from '@/components/modules/dashboard/summary-card'
import { Icon } from '@/components/ui/icon'

function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function pct(part: number, total: number) {
  if (total === 0) return null
  return ((part / total) * 100).toFixed(1) + '%'
}

const MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']

function LinhaCategoria({ linha, totalSecao }: { linha: DFCLinha; totalSecao: number }) {
  const p = pct(linha.total, totalSecao)
  return (
    <tr className="border-t" style={{ borderColor: 'var(--color-bg-surface)' }}>
      <td className="pl-8 pr-4 py-2 text-sm" style={{ color: 'var(--color-text-secondary)' }}>
        {linha.categoria_icone && <span className="mr-1">{linha.categoria_icone}</span>}
        {linha.categoria_nome}
      </td>
      <td className="px-4 py-2 text-sm text-right tabular-nums" style={{ color: 'var(--color-text-primary)' }}>
        {fmt(linha.total)}
      </td>
      <td className="pl-4 pr-6 py-2 text-xs text-right tabular-nums w-16" style={{ color: 'var(--color-text-muted)' }}>
        {p ?? ''}
      </td>
    </tr>
  )
}

function SecaoTabela({
  titulo, linhas, semCategoria, total, sinal,
}: {
  titulo: string
  linhas: DFCLinha[]
  semCategoria: number
  total: number
  sinal: 1 | -1
}) {
  const color = sinal === 1 ? '#1E8449' : '#C0392B'
  return (
    <>
      <tr style={{ backgroundColor: 'var(--color-bg-surface)' }}>
        <td className="px-4 py-2 text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--color-text-secondary)', letterSpacing: '0.08em' }}>
          {titulo}
        </td>
        <td className="px-4 py-2 text-sm font-semibold text-right tabular-nums" style={{ color: total === 0 ? 'var(--color-text-muted)' : color }}>
          {total === 0 ? '—' : fmt(total)}
        </td>
        <td className="pr-6 py-2" />
      </tr>
      {linhas.map((l) => (
        <LinhaCategoria key={l.categoria_id} linha={l} totalSecao={total} />
      ))}
      {semCategoria > 0 && (
        <LinhaCategoria
          linha={{ categoria_id: '__sem_categoria__', categoria_nome: 'Sem categoria', categoria_icone: null, total: semCategoria }}
          totalSecao={total}
        />
      )}
    </>
  )
}

interface Props {
  dfcData: DFCData
  mes: number
  ano: number
  frenteId: string
  costCenters: CostCenter[]
}

export function DFCClient({ dfcData, mes, ano, frenteId, costCenters }: Props) {
  const router = useRouter()

  function navigate(delta: number) {
    let m = mes + delta
    let a = ano
    if (m > 12) { m = 1; a++ }
    if (m < 1)  { m = 12; a-- }
    router.push(`/financeiro/dfc?mes=${m}&ano=${a}${frenteId ? `&frente=${frenteId}` : ''}`)
  }

  function mudarFrente(novaFrente: string) {
    router.push(`/financeiro/dfc?mes=${mes}&ano=${ano}${novaFrente ? `&frente=${novaFrente}` : ''}`)
  }

  const { entradas, saidas, entradas_sem_categoria, saidas_sem_categoria, saldo_inicial, saldo_final } = dfcData

  const totalEntradas = entradas.reduce((s, l) => s + l.total, 0) + entradas_sem_categoria
  const totalSaidas   = saidas.reduce((s, l) => s + l.total, 0) + saidas_sem_categoria
  const movimentoLiquido = totalEntradas - totalSaidas

  const hasSemDados = entradas.length === 0 && saidas.length === 0 && entradas_sem_categoria === 0 && saidas_sem_categoria === 0

  return (
    <>
      <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
        <div className="flex flex-1 min-w-0 items-center gap-3">
          <div className="flex-1 min-w-0 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>
              DFC
            </h1>
            <Breadcrumb />
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => navigate(-1)}
              className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
              style={{ color: 'var(--color-text-secondary)' }} aria-label="Mês anterior">
              <Icon name="chevron-left" size={16} />
            </button>
            <span className="text-sm font-semibold px-2 min-w-[120px] text-center"
              style={{ color: 'var(--color-text-primary)' }}>
              {MESES[mes - 1]} {ano}
            </span>
            <button onClick={() => navigate(1)}
              className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
              style={{ color: 'var(--color-text-secondary)' }} aria-label="Próximo mês">
              <Icon name="chevron-right" size={16} />
            </button>
          </div>
          {costCenters.length > 0 && (
            <select
              value={frenteId} onChange={(e) => mudarFrente(e.target.value)}
              className="h-9 rounded-lg border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]"
              style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', backgroundColor: 'white' }}
            >
              <option value="">Todas as frentes</option>
              {costCenters.filter((c) => c.ativo).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          )}
        </div>
        <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
          Regime de caixa · Apenas lançamentos ligados a conta bancária
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <SummaryCard icon="wallet" title="Saldo Inicial" value={fmt(saldo_inicial)} caption="início do período" />
        <SummaryCard icon="dollar" title="Entradas" value={fmt(totalEntradas)} caption="recebimentos realizados" delay={60} />
        <SummaryCard icon="file" title="Saídas" value={fmt(totalSaidas)} caption="pagamentos realizados" delay={120} accent={totalSaidas > 0 ? 'red' : undefined} />
        <SummaryCard icon="briefcase" title="Saldo Final" value={fmt(saldo_final)} caption={`movimento líquido: ${fmt(movimentoLiquido)}`} accent={saldo_final < 0 ? 'red' : undefined} delay={180} />
      </div>

      {hasSemDados ? (
        <div className="app-card flex flex-col items-center justify-center py-16 gap-2"
          style={{ color: 'var(--color-text-muted)' }}>
          <p className="text-sm">Nenhum lançamento realizado neste período.</p>
        </div>
      ) : (
        <div className="app-card overflow-hidden">
          <table className="w-full text-sm">
            <thead style={{ backgroundColor: 'var(--color-bg-surface)' }}>
              <tr>
                <th className="text-left px-4 py-2.5 font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                  Demonstração do Fluxo de Caixa
                </th>
                <th className="text-right px-4 py-2.5 font-medium w-36" style={{ color: 'var(--color-text-secondary)' }}>
                  Realizado
                </th>
                <th className="text-right pr-6 py-2.5 font-medium w-16" style={{ color: 'var(--color-text-muted)' }}>
                  %
                </th>
              </tr>
            </thead>
            <tbody>
              <SecaoTabela titulo="Entradas" linhas={entradas} semCategoria={entradas_sem_categoria} total={totalEntradas} sinal={1} />
              <SecaoTabela titulo="Saídas" linhas={saidas} semCategoria={saidas_sem_categoria} total={totalSaidas} sinal={-1} />
              <tr style={{ borderTop: '2px solid var(--color-bg-surface)', backgroundColor: movimentoLiquido >= 0 ? '#F0FFF4' : '#FFF5F5' }}>
                <td className="px-4 py-3 font-bold text-sm" style={{ color: 'var(--color-text-primary)', fontFamily: 'Manrope' }}>
                  {movimentoLiquido >= 0 ? '✓ ' : '✗ '}Movimento Líquido do Período
                </td>
                <td className="px-4 py-3 font-bold text-base text-right tabular-nums" style={{ color: movimentoLiquido >= 0 ? '#1E8449' : '#C0392B' }}>
                  {fmt(movimentoLiquido)}
                </td>
                <td className="pr-6 py-3" />
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
