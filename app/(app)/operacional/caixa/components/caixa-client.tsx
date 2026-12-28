'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { TABLE_WRAPPER_CLASS, TH_CLASS, ROW_CLASS, ROW_STYLE } from '@/components/ui/table-styles'
import { FormularioCaixa, MenuCaixa, brl, type AcaoCaixa } from '../../frente-de-caixa/components/formulario-caixa'
import type { CashSession, CashSessionSummary, CashSessionHistorico } from '../../frente-de-caixa/queries'

// Operacional > Caixa no formato do protótipo: barra com o estado do caixa ("Nenhum caixa aberto" +
// Abrir caixa, ou "Caixa aberto desde…" + Abrir tela de venda + menu Caixa), o formulário da ação
// escolhida na própria página e os cartões Dinheiro na gaveta, Vendas deste caixa, Saídas e entradas
// de dinheiro e Caixas fechados.

const FORMA_LABELS: Record<string, string> = {
  dinheiro: 'Dinheiro',
  pix: 'PIX',
  credito: 'Cartão de crédito',
  debito: 'Cartão de débito',
  outro: 'Outro',
}

const TD = 'px-[14px] py-3 text-sm'
const NUM = `${TD} text-right tabular-nums whitespace-nowrap`

function dataHora(iso: string) {
  const d = new Date(iso)
  return `${d.toLocaleDateString('pt-BR')} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
}

function Cartao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="app-card p-6 flex flex-col gap-3">
      <h2 className="text-lg font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{titulo}</h2>
      {children}
    </section>
  )
}

function Vazio({ children }: { children: React.ReactNode }) {
  return <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>{children}</p>
}

const linhaTotal = { ...ROW_STYLE, fontWeight: 700 }

interface Props {
  companyId: string
  sessao: CashSession | null
  resumo: CashSessionSummary | null
  esperado: number
  fechados: CashSessionHistorico[]
}

export function CaixaClient({ companyId, sessao, resumo, esperado, fechados }: Props) {
  const [acao, setAcao] = useState<AcaoCaixa | null>(null)

  const btnPrimario = 'inline-flex items-center justify-center h-10 px-4 rounded-lg text-sm font-semibold text-white transition-opacity hover:opacity-90'
  const sty = { color: 'var(--color-text-primary)' }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Caixa</h1>
        <Breadcrumb />
      </div>

      {/* Barra de estado do caixa */}
      <div className="app-card px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
          {sessao
            ? <>Caixa <b style={sty}>aberto</b> desde {dataHora(sessao.opened_at)} · {sessao.operador || 'Operador não informado'}</>
            : 'Nenhum caixa aberto'}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {sessao ? (
            <>
              <Link href="/operacional/frente-de-caixa" className={btnPrimario} style={{ backgroundColor: 'var(--color-brand)' }}>
                Abrir tela de venda
              </Link>
              <MenuCaixa aberta={acao} onEscolher={setAcao} />
            </>
          ) : (
            <Link href="/operacional/caixa/abrir" className={btnPrimario} style={{ backgroundColor: 'var(--color-brand)' }}>
              Abrir caixa
            </Link>
          )}
        </div>
      </div>

      {sessao && acao && (
        <FormularioCaixa
          key={acao}
          acao={acao}
          companyId={companyId}
          esperado={esperado}
          onCancelar={() => setAcao(null)}
          onConcluido={() => setAcao(null)}
        />
      )}

      {sessao && resumo && (
        <>
          <Cartao titulo="Dinheiro na gaveta">
            <div className={TABLE_WRAPPER_CLASS}>
              <table className="w-full max-w-xl">
                <tbody>
                  <tr className={ROW_CLASS} style={ROW_STYLE}><td className={TD}>Valor inicial</td><td className={NUM}>{brl(sessao.saldo_abertura)}</td></tr>
                  <tr className={ROW_CLASS} style={ROW_STYLE}><td className={TD}>Vendas em dinheiro</td><td className={NUM}>+ {brl(resumo.totalPorFormaPagamento['dinheiro'] ?? 0)}</td></tr>
                  <tr className={ROW_CLASS} style={ROW_STYLE}><td className={TD}>Entradas de dinheiro</td><td className={NUM}>+ {brl(resumo.totalSuprimentos)}</td></tr>
                  <tr className={ROW_CLASS} style={ROW_STYLE}><td className={TD}>Saídas de dinheiro</td><td className={NUM}>− {brl(resumo.totalSangrias)}</td></tr>
                  <tr className={ROW_CLASS} style={linhaTotal}><td className={TD}>Esperado na gaveta</td><td className={NUM}>{brl(esperado)}</td></tr>
                </tbody>
              </table>
            </div>
          </Cartao>

          <Cartao titulo="Vendas deste caixa">
            {resumo.qtdVendas === 0 ? (
              <Vazio>Nenhuma venda ainda. Use a tela de venda.</Vazio>
            ) : (
              <div className={TABLE_WRAPPER_CLASS}>
                <table className="w-full">
                  <thead>
                    <tr>
                      <th className={TH_CLASS}>Forma de pagamento</th>
                      <th className={`${TH_CLASS} text-right`}>Vendas</th>
                      <th className={`${TH_CLASS} text-right`}>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(resumo.totalPorFormaPagamento).map(([forma, total]) => (
                      <tr key={forma} className={ROW_CLASS} style={ROW_STYLE}>
                        <td className={TD}>{FORMA_LABELS[forma] ?? forma}</td>
                        <td className={NUM}>{resumo.qtdPorFormaPagamento[forma] ?? 0}</td>
                        <td className={NUM}>{brl(total)}</td>
                      </tr>
                    ))}
                    <tr className={ROW_CLASS} style={linhaTotal}>
                      <td className={TD}>Total vendido</td>
                      <td className={NUM}>{resumo.qtdVendas}</td>
                      <td className={NUM}>{brl(resumo.totalGeral)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </Cartao>

          {resumo.movimentos.length > 0 && (
            <Cartao titulo="Saídas e entradas de dinheiro">
              <div className={TABLE_WRAPPER_CLASS}>
                <table className="w-full">
                  <thead>
                    <tr>
                      <th className={TH_CLASS}>Hora</th>
                      <th className={TH_CLASS}>Tipo</th>
                      <th className={TH_CLASS}>Motivo</th>
                      <th className={`${TH_CLASS} text-right`}>Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resumo.movimentos.map((m) => (
                      <tr key={m.id} className={ROW_CLASS} style={ROW_STYLE}>
                        <td className={`${TD} whitespace-nowrap`}>{new Date(m.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</td>
                        <td className={TD}>{m.tipo === 'sangria' ? 'Saída de dinheiro' : 'Entrada de dinheiro'}</td>
                        <td className={TD}>{m.motivo}</td>
                        <td className={NUM} style={{ color: m.tipo === 'sangria' ? '#C0392B' : '#1E8449' }}>
                          {m.tipo === 'sangria' ? '− ' : '+ '}{brl(m.valor)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Cartao>
          )}
        </>
      )}

      <Cartao titulo="Caixas fechados">
        {fechados.length === 0 ? (
          <Vazio>Nenhum caixa fechado ainda.</Vazio>
        ) : (
          <div className={TABLE_WRAPPER_CLASS}>
            <table className="w-full">
              <thead>
                <tr>
                  <th className={TH_CLASS}>Operador</th>
                  <th className={TH_CLASS}>Abertura</th>
                  <th className={TH_CLASS}>Fechamento</th>
                  <th className={`${TH_CLASS} text-right`}>Esperado</th>
                  <th className={`${TH_CLASS} text-right`}>Contado</th>
                  <th className={`${TH_CLASS} text-right`}>Diferença</th>
                </tr>
              </thead>
              <tbody>
                {fechados.map((s) => {
                  const dif = s.diferenca ?? 0
                  const contado = s.saldo_fechamento ?? 0
                  return (
                    <tr key={s.id} className={ROW_CLASS} style={ROW_STYLE}>
                      <td className={TD}>{s.operador || s.abertoPor}</td>
                      <td className={`${TD} whitespace-nowrap`}>{dataHora(s.opened_at)}</td>
                      <td className={`${TD} whitespace-nowrap`}>{s.closed_at ? dataHora(s.closed_at) : '—'}</td>
                      <td className={NUM}>{brl(contado - dif)}</td>
                      <td className={NUM}>{brl(contado)}</td>
                      <td className={NUM} style={{ color: dif < 0 ? '#C0392B' : dif > 0 ? '#1E8449' : 'var(--color-text-muted)' }}>
                        {dif === 0 ? 'Sem diferença' : `${dif > 0 ? 'Sobra' : 'Falta'} ${brl(Math.abs(dif))}`}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Cartao>
    </div>
  )
}
