'use client'

import { Breadcrumb } from '@/components/layout/breadcrumb'
import { SummaryCard } from '@/components/modules/dashboard/summary-card'
import { ListItem, ListEmpty } from '@/components/ui/list-item'
import type { CashSessionHistorico } from '../../frente-de-caixa/queries'

function formatBRL(val: number) {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
function formatDateTime(iso: string) {
  const d = new Date(iso)
  return `${d.toLocaleDateString('pt-BR')} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
}

interface Props {
  sessoes: CashSessionHistorico[]
}

// Relatório de sessões de caixa (abrir/fechar, sangria/suprimento, quebra/sobra) — só leitura,
// fora do PDV (que é fullscreen e não tem sidebar). A sessão em si é aberta/fechada na Frente de Caixa.
export function CaixaHistoricoClient({ sessoes }: Props) {
  const abertas = sessoes.filter((s) => s.status === 'aberta')
  const fechadas = sessoes.filter((s) => s.status === 'fechada')
  const totalQuebras = fechadas.filter((s) => (s.diferenca ?? 0) < 0).reduce((sum, s) => sum + Math.abs(s.diferenca ?? 0), 0)
  const totalSobras = fechadas.filter((s) => (s.diferenca ?? 0) > 0).reduce((sum, s) => sum + (s.diferenca ?? 0), 0)

  return (
    <div className="flex flex-col min-h-[calc(100dvh-5.5rem)] md:min-h-[calc(100dvh-3rem)]">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Histórico de Caixa</h1>
        <Breadcrumb />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <SummaryCard icon="wallet" title="Caixas abertos agora" value={abertas.length} caption="em algum dispositivo" />
        <SummaryCard icon="briefcase" title="Sessões no histórico" value={sessoes.length} caption="abertas e fechadas" delay={60} />
        <SummaryCard icon="info" title="Quebras" value={formatBRL(totalQuebras)} caption="faltou no fechamento" delay={120} />
        <SummaryCard icon="check" title="Sobras" value={formatBRL(totalSobras)} caption="passou no fechamento" delay={180} />
      </div>

      <div className="app-card p-5 flex flex-col gap-4 flex-1">
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>{sessoes.length} {sessoes.length === 1 ? 'sessão' : 'sessões'}</p>

        <ul className="flex flex-col gap-2">
          {sessoes.length === 0 && <ListEmpty>Nenhuma sessão de caixa ainda.</ListEmpty>}
          {sessoes.map((s) => {
            const diferenca = s.diferenca ?? 0
            return (
              <ListItem
                key={s.id}
                icon="wallet"
                actionsLabel={`sessão de ${s.abertoPor}`}
                actions={[]}
                title={`${formatDateTime(s.opened_at)} — ${s.abertoPor}`}
                subtitle={
                  <>
                    {s.status === 'aberta' ? 'Aberta' : `Fechada ${s.closed_at ? formatDateTime(s.closed_at) : ''}`}
                    {' · '}Vendas {formatBRL(s.totalVendas)}
                    {s.totalSuprimentos > 0 && <> · Suprimentos {formatBRL(s.totalSuprimentos)}</>}
                    {s.totalSangrias > 0 && <> · Sangrias {formatBRL(s.totalSangrias)}</>}
                  </>
                }
                aside={
                  s.status === 'fechada' ? (
                    <span
                      className="text-xs font-semibold px-2 py-0.5 rounded-full whitespace-nowrap"
                      style={diferenca === 0
                        ? { backgroundColor: '#F1F1F1', color: '#6B7280' }
                        : diferenca > 0
                          ? { backgroundColor: '#DCFCE7', color: '#15803D' }
                          : { backgroundColor: '#FEE2E2', color: '#B91C1C' }}
                    >
                      {diferenca === 0 ? 'Sem diferença' : diferenca > 0 ? `Sobra ${formatBRL(diferenca)}` : `Quebra ${formatBRL(Math.abs(diferenca))}`}
                    </span>
                  ) : (
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full whitespace-nowrap" style={{ backgroundColor: 'var(--color-brand-light)', color: 'var(--color-brand)' }}>Em aberto</span>
                  )
                }
              />
            )
          })}
        </ul>
      </div>
    </div>
  )
}
