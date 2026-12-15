'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { SummaryCard } from '@/components/modules/dashboard/summary-card'
import { AddButton } from '@/components/ui/add-button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { SearchField } from '@/components/ui/filter-select'
import { Icon } from '@/components/ui/icon'
import { toast } from '@/lib/toast'
import { cancelarOrdemAction, deleteServiceOrderAction, moverEtapaAction, reativarOrdemAction } from '../actions'
import { indiceEtapa, ETAPA_FINAL, type Etapa } from '../etapas'
import type { ServiceOrder } from '../queries'
import { ModalAgendamento } from './modal-agendamento'
import { ModalOrdemServico } from './modal-ordem-servico'

function formatBRL(val: number) {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
function formatDate(d: string | null) {
  if (!d) return '—'
  const [y, m, day] = d.split('-')
  return `${day}/${m}/${y}`
}
function formatDateTime(iso: string) {
  const d = new Date(iso)
  return `${d.toLocaleDateString('pt-BR')} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
}

const PRIORIDADE_SELO: Record<ServiceOrder['prioridade'], { texto: string; fundo: string; cor: string }> = {
  baixa: { texto: 'Baixa', fundo: '#F1F1F1', cor: '#6B7280' },
  media: { texto: 'Média', fundo: '#DBEAFE', cor: '#1D4ED8' },
  alta: { texto: 'Alta', fundo: '#F5E6D6', cor: '#B8641F' },
  urgente: { texto: 'Urgente', fundo: '#FEE2E2', cor: '#B91C1C' },
}
const AUTORIZACAO_SELO: Record<string, { texto: string; fundo: string; cor: string }> = {
  aguardando: { texto: 'Aguardando autorização', fundo: '#F5E6D6', cor: '#B8641F' },
  autorizada: { texto: 'Autorizada', fundo: '#DCFCE7', cor: '#15803D' },
  recusada: { texto: 'Recusada', fundo: '#FEE2E2', cor: '#B91C1C' },
}

function Selo({ texto, fundo, cor }: { texto: string; fundo: string; cor: string }) {
  return <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap" style={{ backgroundColor: fundo, color: cor }}>{texto}</span>
}

interface Props {
  orders: ServiceOrder[]
  contacts: { id: string; nome: string; tipo: string }[]
  etapas: Etapa[]
  funcionarios: { id: string; nome: string }[]
  produtos: { id: string; nome: string; unidade_medida: string }[]
  companyId: string
}

// Ordens de serviço — quadro Kanban com as etapas do processo (ver etapas.ts e Operacional ›
// Configurações). Para trás, o cartão muda de etapa direto; para a frente, cada etapa tem a
// própria ação na ficha da ordem — avançar pelo quadro só abre a ficha.
export function OrdensServicoClient({ orders, contacts, etapas, funcionarios, produtos, companyId }: Props) {
  const router = useRouter()
  const [modalOpen, setModalOpen] = useState(false)
  const [editingOrder, setEditingOrder] = useState<ServiceOrder | null>(null)
  const [agendando, setAgendando] = useState<ServiceOrder | null>(null)
  const [excluir, setExcluir] = useState<ServiceOrder | null>(null)
  const [excluindo, setExcluindo] = useState(false)
  const [processandoId, setProcessandoId] = useState<string | null>(null)
  const [arrastando, setArrastando] = useState<string | null>(null)
  const [sobre, setSobre] = useState<string | null>(null)
  const [busca, setBusca] = useState('')

  // Colunas: as etapas ativas; uma inativa só aparece enquanto ainda tiver alguma ordem nela
  const colunas = etapas.filter((x) => x.ativo || orders.some((o) => o.etapa === x.key))
  const naoCanceladas = orders.filter((o) => !o.cancelada)
  const concluidas = naoCanceladas.filter((o) => o.etapa === ETAPA_FINAL)
  const canceladas = orders.filter((o) => o.cancelada)
  const totalAberto = naoCanceladas.filter((o) => o.etapa !== ETAPA_FINAL).reduce((s, o) => s + o.valor_total, 0)

  const q = busca.trim().toLowerCase()
  const visiveis = orders.filter((o) => !q || (o.cliente?.nome ?? '').toLowerCase().includes(q) || String(o.numero).includes(q))

  function abrirNovo() { setEditingOrder(null); setModalOpen(true) }
  function abrirEdicao(o: ServiceOrder) { setEditingOrder(o); setModalOpen(true) }

  async function mover(order: ServiceOrder, novaEtapa: string) {
    if (order.etapa === novaEtapa) return
    // Avançando, cada etapa resolve o que falta e avança sozinha: abre a ficha da ordem
    if (indiceEtapa(etapas, novaEtapa) > indiceEtapa(etapas, order.etapa)) { router.push(`/operacional/ordens-de-servico/${order.id}`); return }
    setProcessandoId(order.id)
    const r = await moverEtapaAction(order.id, companyId, novaEtapa)
    setProcessandoId(null)
    if ('error' in r) toast.error(r.error ?? 'Não foi possível mover a ordem.')
    else router.refresh()
  }

  async function handleCancelarReativar(o: ServiceOrder) {
    setProcessandoId(o.id)
    const r = await toast.promise(o.cancelada ? reativarOrdemAction(o.id, companyId) : cancelarOrdemAction(o.id, companyId), {
      loading: o.cancelada ? 'Reativando...' : 'Cancelando...',
      success: o.cancelada ? `Ordem #${String(o.numero).padStart(3, '0')} reativada.` : `Ordem #${String(o.numero).padStart(3, '0')} cancelada.`,
      error: 'Não foi possível atualizar a ordem.',
    })
    setProcessandoId(null)
    if (!('error' in r)) router.refresh()
  }

  async function confirmarExclusao() {
    if (!excluir) return
    setExcluindo(true)
    const r = await toast.promise(deleteServiceOrderAction(excluir.id, companyId), {
      loading: 'Excluindo…',
      success: `Ordem #${String(excluir.numero).padStart(3, '0')} excluída.`,
      error: 'Não foi possível excluir a ordem.',
    })
    setExcluindo(false)
    setExcluir(null)
    if (!('error' in r)) router.refresh()
  }

  return (
    <>
      <div className="flex flex-col min-h-[calc(100dvh-5.5rem)] md:min-h-[calc(100dvh-3rem)]">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Ordens de Serviço</h1>
          <Breadcrumb />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          <SummaryCard icon="briefcase" title="Em andamento" value={naoCanceladas.length - concluidas.length} caption="não concluídas" />
          <SummaryCard icon="check" title="Concluídas" value={concluidas.length} caption="recebimento lançado" delay={60} />
          <SummaryCard icon="dollar" title="Valor em aberto" value={formatBRL(totalAberto)} caption="ainda não concluídas" delay={120} />
          <SummaryCard icon="info" title="Canceladas" value={canceladas.length} caption="podem ser reativadas" delay={180} />
        </div>

        <div className="app-card p-5 flex flex-col gap-4 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
              {orders.length} {orders.length === 1 ? 'ordem' : 'ordens'}
            </p>
            <AddButton onClick={abrirNovo} label="Nova ordem" />
          </div>

          <SearchField value={busca} onChange={setBusca} placeholder="Pesquisar por cliente ou número..." />

          <div className="overflow-x-auto pb-2 -mx-1 px-1 flex-1 flex flex-col">
            <div className="flex gap-3 flex-1" style={{ minWidth: `${colunas.length * 252}px` }}>
              {colunas.map((etapa) => {
                const final = etapa.key === ETAPA_FINAL
                const cards = visiveis.filter((o) => o.etapa === etapa.key)
                const destacar = sobre === etapa.key
                return (
                  <section
                    key={etapa.key}
                    aria-label={etapa.label}
                    className="flex flex-col rounded-xl flex-1 min-w-[240px]"
                    style={{
                      backgroundColor: `color-mix(in srgb, var(--color-brand) ${destacar ? 20 : 10}%, transparent)`,
                      border: `2px solid ${destacar ? 'var(--color-brand)' : 'transparent'}`,
                      transition: 'background-color 0.15s, border-color 0.15s',
                    }}
                    onDragOver={(ev) => { ev.preventDefault(); ev.dataTransfer.dropEffect = 'move'; setSobre(etapa.key) }}
                    onDragLeave={(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget as Node)) setSobre(null) }}
                    onDrop={(ev) => {
                      ev.preventDefault()
                      setSobre(null)
                      setArrastando(null)
                      const alvo = orders.find((o) => o.id === ev.dataTransfer.getData('ordemId'))
                      if (alvo) mover(alvo, etapa.key)
                    }}
                  >
                    <header className="flex items-center gap-2 px-3 pt-3 pb-2">
                      <h3 className="text-xs font-bold flex-1" style={{ color: 'var(--color-brand)' }}>
                        {etapa.label}
                        {!etapa.ativo && <span className="ml-1.5 font-semibold" style={{ color: 'var(--color-text-muted)' }}>· inativa</span>}
                      </h3>
                      <span className="text-xs rounded-full px-1.5 py-0.5 font-semibold shrink-0" style={{ backgroundColor: 'color-mix(in srgb, var(--color-brand) 15%, transparent)', color: 'var(--color-brand)' }}>
                        {cards.length}
                      </span>
                    </header>

                    <div className="flex flex-col gap-2 px-2 pb-3 flex-1 min-h-[96px]">
                      {cards.length === 0 && (
                        <p className="text-xs text-center px-2 py-6 rounded-lg border-2 border-dashed" style={{ borderColor: destacar ? 'var(--color-brand)' : 'color-mix(in srgb, var(--color-brand) 35%, transparent)', color: 'var(--color-text-muted)' }}>
                          {final ? 'A ordem termina ao concluir a execução na ficha.' : 'Arraste uma ordem até aqui.'}
                        </p>
                      )}
                      {cards.map((o) => {
                        const ocupado = processandoId === o.id
                        const prioridade = PRIORIDADE_SELO[o.prioridade]
                        const autorizacao = AUTORIZACAO_SELO[o.autorizacao]
                        return (
                          <article
                            key={o.id}
                            draggable
                            onDragStart={(ev) => { ev.dataTransfer.setData('ordemId', o.id); ev.dataTransfer.effectAllowed = 'move'; setArrastando(o.id) }}
                            onDragEnd={() => { setArrastando(null); setSobre(null) }}
                            onClick={() => router.push(`/operacional/ordens-de-servico/${o.id}`)}
                            className="rounded-lg border bg-white cursor-pointer select-none min-h-24"
                            style={{
                              borderColor: 'var(--color-card-border)',
                              opacity: arrastando === o.id ? 0.35 : ocupado ? 0.65 : o.cancelada ? 0.55 : 1,
                              boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
                            }}
                          >
                            <div className="p-3 flex flex-col gap-2">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-bold truncate" style={{ color: 'var(--color-text-primary)' }}>#{String(o.numero).padStart(3, '0')}</p>
                                <span className="text-xs font-semibold tabular-nums whitespace-nowrap" style={{ color: 'var(--color-text-primary)' }}>{formatBRL(o.valor_total)}</span>
                              </div>
                              <p className="text-xs truncate" style={{ color: 'var(--color-text-muted)' }}>{o.cliente?.nome ?? 'Sem cliente'}</p>

                              <div className="flex flex-wrap gap-1">
                                {o.cancelada && <Selo texto="Cancelada" fundo="#FEE2E2" cor="#B91C1C" />}
                                <Selo {...prioridade} />
                                {autorizacao && <Selo {...autorizacao} />}
                                {!etapa.padrao && <Selo texto="Controle interno" fundo="#F3F4F6" cor="#4B5563" />}
                              </div>

                              {o.funcionario?.nome && <p className="text-[11px] truncate" style={{ color: 'var(--color-text-muted)' }}>{o.funcionario.nome}</p>}
                              {o.agendamento_em && <p className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>Agendado {formatDateTime(o.agendamento_em)}</p>}
                              {o.conclusao_real && <p className="text-[11px]" style={{ color: '#15803D' }}>Concluída {formatDate(o.conclusao_real)}</p>}

                              <div className="flex items-center gap-1 pt-1 border-t" style={{ borderColor: 'var(--color-bg-surface)' }} onClick={(ev) => ev.stopPropagation()}>
                                <button type="button" title="Editar" onClick={() => abrirEdicao(o)} className="p-1 rounded hover:bg-gray-100" style={{ color: 'var(--color-text-muted)' }}><Icon name="pencil" size={14} /></button>
                                <button type="button" title="Agendar" onClick={() => setAgendando(o)} className="p-1 rounded hover:bg-gray-100" style={{ color: 'var(--color-text-muted)' }}><Icon name="calendar" size={14} /></button>
                                <button type="button" title={o.cancelada ? 'Reativar' : 'Cancelar'} disabled={ocupado} onClick={() => handleCancelarReativar(o)} className="p-1 rounded hover:bg-gray-100" style={{ color: 'var(--color-text-muted)' }}><Icon name={o.cancelada ? 'eye' : 'eye-off'} size={14} /></button>
                                <button type="button" title="Excluir" onClick={() => setExcluir(o)} className="p-1 rounded hover:bg-gray-100 ml-auto" style={{ color: 'var(--color-text-muted)' }}><Icon name="trash" size={14} /></button>
                              </div>
                            </div>
                          </article>
                        )
                      })}
                    </div>
                  </section>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      <ModalOrdemServico open={modalOpen} onClose={() => setModalOpen(false)} companyId={companyId} order={editingOrder} contacts={contacts} funcionarios={funcionarios} produtos={produtos} />
      <ModalAgendamento open={!!agendando} onClose={() => setAgendando(null)} companyId={companyId} order={agendando} />

      <ConfirmDialog
        open={!!excluir}
        onClose={() => { if (!excluindo) setExcluir(null) }}
        onConfirm={confirmarExclusao}
        loading={excluindo}
        title="Excluir ordem de serviço"
        confirmLabel="Excluir"
        message={<p>Excluir a ordem <strong>#{excluir ? String(excluir.numero).padStart(3, '0') : ''}</strong>?</p>}
      />
    </>
  )
}
