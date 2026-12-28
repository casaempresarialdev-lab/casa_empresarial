'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Accordion } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Icon } from '@/components/ui/icon'
import { toast } from '@/lib/toast'
import {
  agendarServicoAction, aprovarClienteAction, deleteServiceOrderAction, avancarEtapaPersonalizadaAction, concluirExecucaoAction, emitirPropostaAction,
  enviarPropostaEmailAction,
} from '../../actions'
import {
  ETAPA_AGENDAR, ETAPA_APROVACAO_CLIENTE, ETAPA_EXECUCAO, ETAPA_FINAL, ETAPA_PROPOSTA, isPersonalizada, type Etapa,
} from '../../etapas'
import type { ServiceOrder } from '../../queries'
import type { ProposalTemplate } from '../../../propostas/queries'
import { renderPropostaHtml } from '@/lib/propostas/render'
import { BLOCOS_PADRAO, type PropostaContexto } from '@/lib/propostas/types'
import { TABLE_HEAD_STYLE, TABLE_WRAPPER_CLASS, TH_CLASS, ROW_CLASS, ROW_STYLE } from '@/components/ui/table-styles'
import { AUTORIZACAO_SELO, PRIORIDADE_SELO, Selo, dataBr, dataHora, numOrdem, useSituacaoOrdem } from '../../components/os-ui'

const NI = 'Não informado'
const FORMA_LABELS: Record<string, string> = {
  dinheiro: 'Dinheiro', pix: 'Pix', credito: 'Cartão de crédito', debito: 'Cartão de débito', boleto: 'Boleto', outro: 'Outro',
}

function Card({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="app-card p-5">
      <h2 className="font-bold mb-3" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{titulo}</h2>
      {children}
    </section>
  )
}

function Linhas({ itens }: { itens: [string, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[minmax(110px,170px)_1fr] gap-x-4 gap-y-2 text-sm">
      {itens.map(([k, v], i) => (
        <div key={`${k}-${i}`} className="contents">
          <dt style={{ color: 'var(--color-text-muted)' }}>{k}</dt>
          <dd className="break-words min-w-0" style={{ color: 'var(--color-text-primary)' }}>{v || NI}</dd>
        </div>
      ))}
    </dl>
  )
}

function formatBRL(val: number) {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
function formatData(iso: string | null) {
  if (!iso) return null
  const d = new Date(iso)
  return `${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
}
function formatCpfCnpj(doc: string | null | undefined) {
  if (!doc) return '—'
  const digits = doc.replace(/\D/g, '')
  if (digits.length === 14) return digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
  if (digits.length === 11) return digits.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4')
  return doc
}

interface Props {
  order: ServiceOrder
  etapas: Etapa[]
  companyId: string
  /** Pedido de Venda sincronizado automaticamente com esta ordem (ver actions.ts) */
  pedidoVenda: { id: string; numero: number } | null
  empresa: PropostaContexto['empresa']
  templates: ProposalTemplate[]
}

export function FichaOrdemServico({ order, etapas, companyId, pedidoVenda, empresa, templates }: Props) {
  const router = useRouter()
  const { pedirCancelamento, reativar, processando, dialogo } = useSituacaoOrdem(companyId)
  const [aberta, setAberta] = useState<string | null>(order.etapa)
  const [enviando, setEnviando] = useState(false)
  const [enviandoEmail, setEnviandoEmail] = useState(false)
  const [modeloId, setModeloId] = useState(order.proposal_template_id ?? '')
  const [excluirAberto, setExcluirAberto] = useState(false)
  const [excluindo, setExcluindo] = useState(false)

  async function confirmarExclusao() {
    setExcluindo(true)
    const r = await deleteServiceOrderAction(order.id, companyId)
    setExcluindo(false)
    if ('error' in r && r.error) { toast.error(r.error); return }
    toast(`Ordem ${numOrdem(order.numero)} excluída.`)
    router.push('/operacional/ordens-de-servico')
    router.refresh()
  }

  const colunas = etapas.filter((e) => e.ativo || e.key === order.etapa)
  const etapaAtual = etapas.find((e) => e.key === order.etapa)

  async function rodar(acao: () => Promise<{ error?: string; [key: string]: unknown }>, msgs: { loading: string; success: string }) {
    setEnviando(true)
    const r = await toast.promise(acao(), { ...msgs, error: 'Não foi possível concluir.' })
    setEnviando(false)
    if (!('error' in r)) router.refresh()
  }

  function contextoProposta(): PropostaContexto {
    return {
      empresa,
      cliente: {
        tipoLabel: order.cliente?.tipo === 'PJ' ? 'Razão Social' : 'Nome',
        nome: order.cliente?.nome ?? '—',
        documentoLabel: order.cliente?.tipo === 'PJ' ? 'CNPJ' : 'CPF',
        documento: formatCpfCnpj(order.cliente?.cpf_cnpj),
      },
      itens: order.itens.map((it) => ({ descricao: it.descricao, valor: it.valor })),
    }
  }

  function modeloEscolhido() {
    const tpl = templates.find((t) => t.id === modeloId)
    return { nome: tpl?.nome ?? `Proposta OS #${String(order.numero).padStart(3, '0')}`, blocos: tpl?.blocos ?? BLOCOS_PADRAO }
  }

  function baixarPropostaPdf() {
    const win = window.open('', '_blank')
    if (!win) return
    const { nome, blocos } = modeloEscolhido()
    win.document.write(renderPropostaHtml(nome, blocos, contextoProposta()))
    win.document.close()
  }

  function linkProposta() {
    return `${window.location.origin}/proposta/${order.proposta_token}`
  }

  async function copiarLinkProposta() {
    await navigator.clipboard.writeText(linkProposta())
    toast('Link da proposta copiado.')
  }

  function enviarWhatsapp() {
    const numero = order.cliente?.whatsapp?.replace(/\D/g, '')
    if (!numero) return
    const texto = encodeURIComponent(`Olá! Segue a proposta de serviço: ${linkProposta()}`)
    window.open(`https://wa.me/55${numero}?text=${texto}`, '_blank')
  }

  async function handleEnviarEmail() {
    setEnviandoEmail(true)
    await toast.promise(enviarPropostaEmailAction(order.id, companyId), {
      loading: 'Enviando e-mail…', success: 'Proposta enviada por e-mail.', error: 'Não foi possível enviar o e-mail.',
    })
    setEnviandoEmail(false)
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-6">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Ordens de Serviço</h1>
        <Breadcrumb current={`OS ${numOrdem(order.numero)}`} />
      </div>

      <button type="button" onClick={() => router.push('/operacional/ordens-de-servico')} className="inline-flex items-center gap-1 text-sm mb-3 hover:underline" style={{ color: 'var(--color-text-secondary)' }}>
        <Icon name="chevron-left" size={14} /> Voltar para <b>Ordens de Serviço</b>
      </button>

      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-14 h-14 rounded-full flex items-center justify-center shrink-0 text-xl font-bold" style={{ backgroundColor: 'var(--color-brand-light)', color: 'var(--color-brand)' }} aria-hidden="true">
            {((order.cliente?.nome ?? '?').trim()[0] ?? '?').toUpperCase()}
          </span>
          <div className="min-w-0">
            <h2 className="text-2xl font-extrabold break-words" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>
              {numOrdem(order.numero)} · {order.cliente?.nome ?? 'Sem cliente'}
            </h2>
            <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Ordem de serviço</p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              <Selo texto={etapaAtual?.label ?? order.etapa} fundo={order.etapa === ETAPA_FINAL ? '#DCFCE7' : '#FEF3C7'} cor={order.etapa === ETAPA_FINAL ? '#15803D' : '#B45309'} />
              <Selo {...PRIORIDADE_SELO[order.prioridade]} texto={`Prioridade ${PRIORIDADE_SELO[order.prioridade].texto.toLowerCase()}`} />
              {order.cancelada && <Selo texto="Cancelada" fundo="#FEE2E2" cor="#B91C1C" />}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={() => router.push(`/operacional/ordens-de-servico/${order.id}/editar`)}>Editar</Button>
          {order.cancelada
            ? <Button type="button" onClick={() => reativar(order)} loading={processando === order.id}>Reativar</Button>
            : <Button type="button" variant="danger" onClick={() => pedirCancelamento(order)} disabled={processando === order.id}>Cancelar</Button>}
          <Button type="button" variant="ghost" onClick={() => setExcluirAberto(true)}>Excluir</Button>
        </div>
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {([
            ['Valor', formatBRL(order.valor_total)],
            ['Custo estimado', formatBRL(order.custo_estimado ?? 0)],
            ['Conclusão esperada', dataBr(order.conclusao_esperada) ?? '—'],
            ['Agendamento', dataHora(order.agendamento_em) ?? 'Não agendado'],
          ] as const).map(([k, v]) => (
            <div key={k} className="app-card p-4 text-center">
              <span className="block text-xs font-medium mb-1" style={{ color: 'var(--color-text-muted)' }}>{k}</span>
              <span className="text-xl font-bold break-words" style={{ color: 'var(--color-text-primary)' }}>{v}</span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card titulo="Serviço">
            <Linhas itens={[
              ['Cliente', order.cliente?.nome],
              ['Local da tarefa', order.local],
              ['Funcionário designado', order.funcionario?.nome ?? 'Sem funcionário'],
              ['Nível de prioridade', PRIORIDADE_SELO[order.prioridade].texto],
              ['Forma de pagamento', order.forma_pagamento ? (FORMA_LABELS[order.forma_pagamento] ?? order.forma_pagamento) : null],
            ]} />
          </Card>
          <Card titulo="Autorização">
            <Linhas itens={[['Situação da autorização', AUTORIZACAO_SELO[order.autorizacao]?.texto]]} />
          </Card>
          <Card titulo="Itens do serviço">
            {order.itens.length === 0 ? (
              <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Nenhum item informado.</p>
            ) : (
              <div className={TABLE_WRAPPER_CLASS}>
                <table className="w-full text-sm">
                  <thead style={TABLE_HEAD_STYLE}>
                    <tr><th className={TH_CLASS}>Serviço</th><th className={`${TH_CLASS} text-right`}>Valor</th></tr>
                  </thead>
                  <tbody>
                    {order.itens.map((it, idx) => (
                      <tr key={idx} className={ROW_CLASS} style={ROW_STYLE}>
                        <td className="px-[14px] py-2.5" style={{ color: 'var(--color-text-primary)' }}>{it.descricao}</td>
                        <td className="px-[14px] py-2.5 text-right tabular-nums">{formatBRL(it.valor)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-right font-bold pt-3" style={{ color: 'var(--color-text-primary)' }}>Total: {formatBRL(order.valor_total)}</p>
              </div>
            )}
          </Card>
          <Card titulo="Pedido de venda">
            {pedidoVenda ? (
              <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                Os itens desta ordem entram no{' '}
                <button type="button" onClick={() => router.push(`/operacional/pedidos-venda/${pedidoVenda.id}`)} className="font-semibold hover:underline" style={{ color: 'var(--color-brand)' }}>
                  Pedido de Venda {numOrdem(pedidoVenda.numero)}
                </button>.
              </p>
            ) : (
              <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Nenhum pedido de venda ligado ainda.</p>
            )}
          </Card>
          <Card titulo="Ferramentas e materiais">
            {(order.materiais ?? []).length === 0
              ? <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Nenhum item informado.</p>
              : <Linhas itens={(order.materiais ?? []).map((m) => [m.produto?.nome ?? 'Produto removido', `${m.quantidade} ${m.produto?.unidade_medida ?? ''}`.trim()] as [string, React.ReactNode])} />}
          </Card>
          <Card titulo="Datas">
            <Linhas itens={[
              ['Data da ordem', dataBr(order.data)],
              ['Conclusão esperada', dataBr(order.conclusao_esperada)],
              ['Conclusão real', dataBr(order.conclusao_real) ?? 'Marcada quando o serviço for concluído'],
            ]} />
          </Card>
        </div>

        <Card titulo="Observações">
          <p className="text-sm whitespace-pre-wrap" style={{ color: order.observacao ? 'var(--color-text-primary)' : 'var(--color-text-muted)' }}>{order.observacao || 'Sem observações.'}</p>
        </Card>

        <section className="flex flex-col gap-3">
          <div>
            <h2 className="text-lg font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>Andamento</h2>
            <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>A ordem avança sozinha quando o objetivo de cada etapa é cumprido.</p>
          </div>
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
                    <div className="flex flex-col gap-1 max-w-xs">
                      <label className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>Modelo de proposta</label>
                      <select
                        value={modeloId}
                        onChange={(e) => setModeloId(e.target.value)}
                        className="h-9 rounded-lg border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]"
                        style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', backgroundColor: 'white' }}
                      >
                        <option value="">Padrão do sistema</option>
                        {templates.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
                      </select>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button type="button" variant="secondary" disabled={order.itens.length === 0} onClick={baixarPropostaPdf}>Baixar proposta (PDF)</Button>
                      <Button type="button" variant="secondary" disabled={order.itens.length === 0} onClick={copiarLinkProposta}>Copiar link</Button>
                      <Button type="button" variant="secondary" disabled={order.itens.length === 0 || !order.cliente?.email} loading={enviandoEmail} onClick={handleEnviarEmail}>Enviar por e-mail</Button>
                      <Button type="button" variant="secondary" disabled={order.itens.length === 0 || !order.cliente?.whatsapp} onClick={enviarWhatsapp}>Enviar por WhatsApp</Button>
                      {order.proposta_emitida_em ? (
                        <Button type="button" variant="ghost" loading={enviando} onClick={() => rodar(() => emitirPropostaAction(order.id, companyId, modeloId || null), { loading: 'Reemitindo…', success: 'Proposta reemitida.' })}>Reemitir</Button>
                      ) : (
                        <Button type="button" disabled={order.itens.length === 0} loading={enviando} onClick={() => rodar(() => emitirPropostaAction(order.id, companyId, modeloId || null), { loading: 'Emitindo…', success: 'Proposta emitida.' })}>Emitir proposta</Button>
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
        </section>
      </div>

      {dialogo}

      <ConfirmDialog
        open={excluirAberto}
        onClose={() => { if (!excluindo) setExcluirAberto(false) }}
        onConfirm={confirmarExclusao}
        loading={excluindo}
        title="Excluir ordem de serviço"
        confirmLabel="Excluir"
        message={<p>Excluir a ordem <strong>{numOrdem(order.numero)}</strong>? O pedido de venda ligado a ela também é apagado.</p>}
      />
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
