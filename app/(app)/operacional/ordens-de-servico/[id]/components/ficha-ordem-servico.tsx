'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Accordion } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { toast } from '@/lib/toast'
import {
  agendarServicoAction, aprovarClienteAction, avancarEtapaPersonalizadaAction, concluirExecucaoAction, emitirPropostaAction,
} from '../../actions'
import {
  ETAPA_AGENDAR, ETAPA_APROVACAO_CLIENTE, ETAPA_EXECUCAO, ETAPA_FINAL, ETAPA_PROPOSTA, isPersonalizada, type Etapa,
} from '../../etapas'
import type { ServiceOrder } from '../../queries'
import { ModalOrdemServico } from '../../components/modal-ordem-servico'

function formatBRL(val: number) {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
function formatData(iso: string | null) {
  if (!iso) return null
  const d = new Date(iso)
  return `${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
}
function formatDateOnly(d: string | null) {
  if (!d) return '—'
  const [y, m, day] = d.split('-')
  return `${day}/${m}/${y}`
}
function formatCpfCnpj(doc: string | null | undefined) {
  if (!doc) return '—'
  const digits = doc.replace(/\D/g, '')
  if (digits.length === 14) return digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
  if (digits.length === 11) return digits.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4')
  return doc
}

const AUTORIZACAO_SELO: Record<string, { texto: string; fundo: string; cor: string }> = {
  nao_necessaria: { texto: 'Não necessária', fundo: '#F1F1F1', cor: '#6B7280' },
  aguardando: { texto: 'Aguardando', fundo: '#F5E6D6', cor: '#B8641F' },
  autorizada: { texto: 'Autorizada', fundo: '#DCFCE7', cor: '#15803D' },
  recusada: { texto: 'Recusada', fundo: '#FEE2E2', cor: '#B91C1C' },
}

function Selo({ texto, fundo, cor }: { texto: string; fundo: string; cor: string }) {
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap" style={{ backgroundColor: fundo, color: cor }}>{texto}</span>
}

interface Props {
  order: ServiceOrder
  etapas: Etapa[]
  contacts: { id: string; nome: string; tipo: string }[]
  funcionarios: { id: string; nome: string }[]
  produtos: { id: string; nome: string; unidade_medida: string }[]
  companyId: string
  /** Pedido de Venda sincronizado automaticamente com esta ordem (ver actions.ts) */
  pedidoVenda: { id: string; numero: number } | null
  companyName: string
  companyCnpj: string
}

export function FichaOrdemServico({ order, etapas, contacts, funcionarios, produtos, companyId, pedidoVenda, companyName, companyCnpj }: Props) {
  const router = useRouter()
  const [editOpen, setEditOpen] = useState(false)
  const [aberta, setAberta] = useState<string | null>(order.etapa)
  const [enviando, setEnviando] = useState(false)

  const colunas = etapas.filter((e) => e.ativo || e.key === order.etapa)

  async function rodar(acao: () => Promise<{ error?: string; [key: string]: unknown }>, msgs: { loading: string; success: string }) {
    setEnviando(true)
    const r = await toast.promise(acao(), { ...msgs, error: 'Não foi possível concluir.' })
    setEnviando(false)
    if (!('error' in r)) router.refresh()
  }

  function baixarPropostaPdf() {
    const win = window.open('', '_blank')
    if (!win) return

    const numOS = `#${String(order.numero).padStart(3, '0')}`
    const clienteNome = order.cliente?.nome ?? '—'
    const clienteDoc = formatCpfCnpj(order.cliente?.cpf_cnpj)
    const clienteTipo = order.cliente?.tipo === 'PJ' ? 'Razão Social' : 'Nome'
    const clienteDocLabel = order.cliente?.tipo === 'PJ' ? 'CNPJ' : 'CPF'

    const itensRows = order.itens.map((it) => `
      <tr><td>${it.descricao}</td><td style="text-align:right">${formatBRL(it.valor)}</td></tr>`).join('')

    win.document.write(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>Proposta ${numOS}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: Arial, sans-serif; font-size: 12px; color: #222; padding: 32px; max-width: 800px; margin: 0 auto; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; border-bottom: 2px solid #222; padding-bottom: 16px; }
    .company-name { font-size: 16px; font-weight: 700; }
    .company-cnpj { font-size: 11px; color: #555; margin-top: 2px; }
    .doc-title { text-align: right; }
    .doc-label { font-size: 11px; color: #888; font-weight: 600; text-transform: uppercase; letter-spacing: .06em; }
    .doc-num { font-size: 22px; font-weight: 700; color: #1a3a6b; }
    .section { margin-bottom: 20px; }
    .section-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: #888; border-bottom: 1px solid #ddd; padding-bottom: 4px; margin-bottom: 10px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 24px; }
    .field-label { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; color: #888; margin-bottom: 2px; }
    .field-value { font-size: 12px; color: #222; }
    table { width: 100%; border-collapse: collapse; }
    th { background: #f5f5f5; text-align: left; padding: 6px 8px; font-size: 11px; font-weight: 600; border-bottom: 1px solid #ddd; }
    td { padding: 6px 8px; border-bottom: 1px solid #eee; font-size: 12px; }
    .total-row { font-weight: 700; font-size: 13px; border-top: 2px solid #222; }
    .total-row td { padding-top: 8px; border-bottom: none; }
    .assinaturas { margin-top: 48px; display: grid; grid-template-columns: 1fr 1fr; gap: 32px; }
    .linha-assinatura { border-top: 1px solid #222; padding-top: 6px; text-align: center; font-size: 11px; color: #555; }
    .footer { margin-top: 32px; padding-top: 12px; border-top: 1px solid #ddd; font-size: 10px; color: #aaa; text-align: center; }
    @media print { body { padding: 16px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="company-name">${companyName || 'Empresa'}</div>
      ${companyCnpj ? `<div class="company-cnpj">CNPJ: ${formatCpfCnpj(companyCnpj)}</div>` : ''}
    </div>
    <div class="doc-title">
      <div class="doc-label">Proposta de Serviço</div>
      <div class="doc-num">${numOS}</div>
    </div>
  </div>

  <div class="section">
    <div class="section-title">Cliente</div>
    <div class="grid">
      <div><div class="field-label">${clienteTipo}</div><div class="field-value">${clienteNome}</div></div>
      <div><div class="field-label">${clienteDocLabel}</div><div class="field-value">${clienteDoc}</div></div>
    </div>
  </div>

  <div class="section">
    <div class="section-title">Dados do Serviço</div>
    <div class="grid">
      <div><div class="field-label">Data</div><div class="field-value">${formatDateOnly(order.data)}</div></div>
      <div><div class="field-label">Local</div><div class="field-value">${order.local ?? '—'}</div></div>
      <div><div class="field-label">Previsão de conclusão</div><div class="field-value">${formatDateOnly(order.conclusao_esperada)}</div></div>
      ${order.observacao ? `<div style="grid-column:1/-1"><div class="field-label">Observação</div><div class="field-value">${order.observacao}</div></div>` : ''}
    </div>
  </div>

  <div class="section">
    <div class="section-title">Itens da Proposta</div>
    <table>
      <thead><tr><th>Descrição</th><th style="text-align:right">Valor</th></tr></thead>
      <tbody>${itensRows}</tbody>
      <tfoot><tr class="total-row"><td style="text-align:right">Total</td><td style="text-align:right">${formatBRL(order.valor_total)}</td></tr></tfoot>
    </table>
  </div>

  <div class="assinaturas">
    <div class="linha-assinatura">${clienteNome}<br>Cliente</div>
    <div class="linha-assinatura">${companyName || 'Empresa'}<br>Prestador</div>
  </div>

  <div class="footer">Documento gerado em ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div>
  <script>window.onload = function() { window.print(); }</script>
</body>
</html>`)
    win.document.close()
  }

  return (
    <>
      <div className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => router.push('/operacional/ordens-de-servico')} className="p-2 rounded-lg hover:bg-gray-100 shrink-0" style={{ color: 'var(--color-text-muted)' }} title="Voltar">
              <Icon name="chevron-left" size={18} />
            </button>
            <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>
              OS #{String(order.numero).padStart(3, '0')}
            </h1>
            {order.cancelada && <Selo texto="Cancelada" fundo="#FEE2E2" cor="#B91C1C" />}
          </div>
          <Breadcrumb current={`OS #${String(order.numero).padStart(3, '0')}`} />
        </div>
        <p className="text-sm mt-1" style={{ color: 'var(--color-text-muted)' }}>{order.cliente?.nome ?? 'Sem cliente'}</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_280px] gap-5 items-start">
        <div className="flex flex-col gap-3">
          {colunas.map((etapa) => {
            const atual = etapa.key === order.etapa
            return (
              <Accordion
                key={etapa.key}
                titulo={etapa.label}
                icone={etapa.key === ETAPA_PROPOSTA ? 'file' : etapa.key === ETAPA_APROVACAO_CLIENTE ? 'check' : etapa.key === ETAPA_AGENDAR ? 'calendar' : etapa.key === ETAPA_EXECUCAO ? 'briefcase' : etapa.key === ETAPA_FINAL ? 'check' : undefined}
                selo={atual ? <Selo texto="Etapa atual" fundo="var(--color-brand-light)" cor="var(--color-brand)" /> : !etapa.ativo ? <Selo texto="Inativa" fundo="#F1F1F1" cor="#6B7280" /> : undefined}
                aberto={aberta === etapa.key}
                onAlternar={() => setAberta((a) => (a === etapa.key ? null : etapa.key))}
              >
                {etapa.key === ETAPA_PROPOSTA && (
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-col gap-1.5">
                      {order.itens.length === 0 && <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Nenhum item lançado ainda.</p>}
                      {order.itens.map((it, idx) => (
                        <div key={idx} className="flex items-center justify-between text-sm">
                          <span style={{ color: 'var(--color-text-primary)' }}>{it.descricao}</span>
                          <span className="tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>{formatBRL(it.valor)}</span>
                        </div>
                      ))}
                      {order.itens.length > 0 && (
                        <div className="flex items-center justify-between text-sm font-bold pt-2 border-t" style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}>
                          <span>Total</span><span>{formatBRL(order.valor_total)}</span>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button type="button" variant="secondary" disabled={order.itens.length === 0} onClick={baixarPropostaPdf}>Baixar proposta (PDF)</Button>
                      {order.proposta_emitida_em ? (
                        <Button type="button" variant="ghost" loading={enviando} onClick={() => rodar(() => emitirPropostaAction(order.id, companyId), { loading: 'Reemitindo…', success: 'Proposta reemitida.' })}>Reemitir</Button>
                      ) : (
                        <Button type="button" disabled={order.itens.length === 0} loading={enviando} onClick={() => rodar(() => emitirPropostaAction(order.id, companyId), { loading: 'Emitindo…', success: 'Proposta emitida.' })}>Emitir proposta</Button>
                      )}
                    </div>
                    {order.proposta_emitida_em && <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Emitida em {formatData(order.proposta_emitida_em)}</p>}
                  </div>
                )}

                {etapa.key === ETAPA_APROVACAO_CLIENTE && (
                  <div className="flex flex-col gap-3">
                    <Selo {...AUTORIZACAO_SELO[order.autorizacao]} />
                    <div className="flex gap-2">
                      <Button type="button" variant={order.autorizacao === 'autorizada' ? 'secondary' : 'primary'} loading={enviando} onClick={() => rodar(() => aprovarClienteAction(order.id, companyId, 'autorizada'), { loading: 'Aprovando…', success: 'Aprovação registrada.' })}>Aprovar</Button>
                      <Button type="button" variant="danger" loading={enviando} onClick={() => rodar(() => aprovarClienteAction(order.id, companyId, 'recusada'), { loading: 'Registrando…', success: 'Recusa registrada.' })}>Recusar</Button>
                    </div>
                  </div>
                )}

                {etapa.key === ETAPA_AGENDAR && (
                  <AgendarInline order={order} companyId={companyId} enviando={enviando} onRodar={rodar} />
                )}

                {etapa.key === ETAPA_EXECUCAO && (
                  <div className="flex flex-col gap-3">
                    {order.funcionario?.nome && <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>Responsável: {order.funcionario.nome}</p>}
                    {order.local && <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>Local: {order.local}</p>}
                    {order.execucao_concluida_em ? (
                      <p className="text-xs" style={{ color: '#15803D' }}>Execução concluída em {formatData(order.execucao_concluida_em)}</p>
                    ) : (
                      <Button type="button" loading={enviando} onClick={() => rodar(() => concluirExecucaoAction(order.id, companyId), { loading: 'Concluindo…', success: 'Execução concluída.' })}>Marcar execução concluída</Button>
                    )}
                  </div>
                )}

                {etapa.key === ETAPA_FINAL && (
                  <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                    {order.conclusao_real
                      ? `Ordem concluída.${order.valor_total > 0 ? ` Recebimento de ${formatBRL(order.valor_total)} lançado no Fluxo de Caixa.` : ''}`
                      : 'A ordem termina ao concluir a execução.'}
                  </p>
                )}

                {isPersonalizada(etapa.key) && (
                  <EtapaPersonalizadaInline order={order} companyId={companyId} enviando={enviando} onRodar={rodar} />
                )}
              </Accordion>
            )
          })}
        </div>

        <aside className="app-card p-4 flex flex-col gap-3">
          <h2 className="text-sm font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>Dados da ordem</h2>
          <dl className="flex flex-col gap-2 text-sm">
            <div><dt className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Cliente</dt><dd style={{ color: 'var(--color-text-primary)' }}>{order.cliente?.nome ?? '—'}</dd></div>
            <div><dt className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Local</dt><dd style={{ color: 'var(--color-text-primary)' }}>{order.local ?? '—'}</dd></div>
            <div><dt className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Prioridade</dt><dd style={{ color: 'var(--color-text-primary)' }}>{order.prioridade}</dd></div>
            {order.observacao && <div><dt className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Observação</dt><dd className="whitespace-pre-wrap" style={{ color: 'var(--color-text-primary)' }}>{order.observacao}</dd></div>}
          </dl>
          <Button type="button" variant="secondary" onClick={() => setEditOpen(true)}>Editar dados, itens e materiais</Button>
          {pedidoVenda && (
            <button
              type="button"
              onClick={() => router.push(`/operacional/pedidos-venda/${pedidoVenda.id}`)}
              className="text-sm font-semibold hover:underline text-left"
              style={{ color: 'var(--color-brand)' }}
            >
              Pedido de Venda #{String(pedidoVenda.numero).padStart(3, '0')} →
            </button>
          )}
        </aside>
      </div>

      <ModalOrdemServico open={editOpen} onClose={() => setEditOpen(false)} companyId={companyId} order={order} contacts={contacts} funcionarios={funcionarios} produtos={produtos} />
    </>
  )
}

type Rodar = (acao: () => Promise<{ error?: string; [key: string]: unknown }>, msgs: { loading: string; success: string }) => Promise<void>

function AgendarInline({ order, companyId, enviando, onRodar }: { order: ServiceOrder; companyId: string; enviando: boolean; onRodar: Rodar }) {
  const [dia, setDia] = useState(order.agendamento_em ? new Date(order.agendamento_em).toISOString().slice(0, 10) : '')
  const [hora, setHora] = useState(order.agendamento_em ? new Date(order.agendamento_em).toTimeString().slice(0, 5) : '')

  return (
    <div className="flex flex-col gap-3">
      {order.agendamento_em && <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Agendado para {formatData(order.agendamento_em)}</p>}
      <div className="grid grid-cols-2 gap-3">
        <input type="date" value={dia} onChange={(e) => setDia(e.target.value)} className="px-3 py-2 rounded-lg border text-sm" style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }} />
        <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} className="px-3 py-2 rounded-lg border text-sm" style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }} />
      </div>
      <Button
        type="button"
        disabled={!dia || !hora}
        loading={enviando}
        onClick={() => onRodar(
          () => agendarServicoAction(order.id, companyId, new Date(`${dia}T${hora}:00`).toISOString()),
          { loading: 'Agendando…', success: 'Agendamento confirmado.' },
        )}
      >
        {order.agendamento_em ? 'Reagendar' : 'Confirmar agendamento'}
      </Button>
    </div>
  )
}

function EtapaPersonalizadaInline({ order, companyId, enviando, onRodar }: { order: ServiceOrder; companyId: string; enviando: boolean; onRodar: Rodar }) {
  const [anotacao, setAnotacao] = useState('')
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor="anotacao-os" className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>Anotações</label>
        <textarea
          id="anotacao-os"
          rows={3}
          maxLength={5000}
          value={anotacao}
          onChange={(e) => setAnotacao(e.target.value)}
          placeholder="O que foi feito nesta etapa (opcional)"
          className="w-full rounded-lg border px-3 py-2 text-sm resize-y focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]"
          style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', backgroundColor: '#fff' }}
        />
        <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Etapa de controle interno: sem integração. A anotação entra na observação da ordem.</p>
      </div>
      <Button type="button" loading={enviando} onClick={() => onRodar(() => avancarEtapaPersonalizadaAction(order.id, companyId, anotacao), { loading: 'Avançando…', success: 'Etapa concluída.' })}>Avançar</Button>
    </div>
  )
}
