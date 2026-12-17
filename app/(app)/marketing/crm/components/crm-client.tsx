'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { SummaryCard } from '@/components/modules/dashboard/summary-card'
import { AddButton } from '@/components/ui/add-button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { SearchField } from '@/components/ui/filter-select'
import { Icon } from '@/components/ui/icon'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { toast } from '@/lib/toast'
import { ETAPAS_FUNIL, ETAPA_LABEL, isEtapaFunil, type EtapaLead } from '@/lib/crm/types'
import { moverEtapaAction, excluirLeadAction, marcarNaoConfirmadoAction, reabrirLeadAction } from '../actions'
import type { Lead, ProximaReuniao } from '../queries'
import { ModalLead } from './modal-lead'
import { ModalEvento } from '../../../calendario/components/modal-evento'
import { Tabs } from '@/components/ui/form-steps'

function formatBRL(val: number) {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
function formatDateTime(iso: string) {
  const d = new Date(iso)
  return `${d.toLocaleDateString('pt-BR')} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
}

interface Props {
  leads: Lead[]
  responsaveis: { id: string; nome: string }[]
  proximasReunioes: Record<string, ProximaReuniao>
  companyId: string
}

export function CrmClient({ leads, responsaveis, proximasReunioes, companyId }: Props) {
  const router = useRouter()
  const [view, setView] = useState<'kanban' | 'lista'>('kanban')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingLead, setEditingLead] = useState<Lead | null>(null)
  const [agendando, setAgendando] = useState<Lead | null>(null)
  const [naoConfirmar, setNaoConfirmar] = useState<Lead | null>(null)
  const [motivo, setMotivo] = useState('')
  const [excluir, setExcluir] = useState<Lead | null>(null)
  const [processandoId, setProcessandoId] = useState<string | null>(null)
  const [arrastando, setArrastando] = useState<string | null>(null)
  const [sobre, setSobre] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const [mostrarArquivados, setMostrarArquivados] = useState(false)

  const noFunil = leads.filter((l) => isEtapaFunil(l.etapa))
  const arquivados = leads.filter((l) => !isEtapaFunil(l.etapa))
  const convertidos = leads.filter((l) => l.etapa === 'convertido')
  const valorEmAberto = noFunil.reduce((s, l) => s + (l.valor_estimado ?? 0), 0)

  const q = busca.trim().toLowerCase()
  const visiveis = noFunil.filter((l) => !q || l.nome.toLowerCase().includes(q) || (l.empresa ?? '').toLowerCase().includes(q))

  function abrirNovo() { setEditingLead(null); setModalOpen(true) }
  function abrirEdicao(l: Lead) { setEditingLead(l); setModalOpen(true) }

  async function mover(lead: Lead, novaEtapa: EtapaLead) {
    if (lead.etapa === novaEtapa) return
    setProcessandoId(lead.id)
    const r = await moverEtapaAction(lead.id, companyId, novaEtapa)
    setProcessandoId(null)
    if ('error' in r && r.error) { toast.error(r.error); return }
    if ('convertido' in r && r.convertido) toast('Lead convertido em contato.')
    router.refresh()
  }

  async function confirmarNaoConfirmado() {
    if (!naoConfirmar) return
    const r = await toast.promise(marcarNaoConfirmadoAction(naoConfirmar.id, companyId, motivo), {
      loading: 'Salvando…', success: 'Lead marcado como não confirmado.', error: 'Não foi possível salvar.',
    })
    if (!('error' in r)) { setNaoConfirmar(null); setMotivo(''); router.refresh() }
  }

  async function reabrir(lead: Lead) {
    setProcessandoId(lead.id)
    const r = await toast.promise(reabrirLeadAction(lead.id, companyId), {
      loading: 'Reabrindo…', success: 'Lead reaberto em "Em contato".', error: 'Não foi possível reabrir.',
    })
    setProcessandoId(null)
    if (!('error' in r)) router.refresh()
  }

  async function confirmarExclusao() {
    if (!excluir) return
    setProcessandoId(excluir.id)
    const r = await toast.promise(excluirLeadAction(excluir.id, companyId), {
      loading: 'Excluindo…', success: 'Lead excluído.', error: 'Não foi possível excluir.',
    })
    setProcessandoId(null)
    setExcluir(null)
    if (!('error' in r)) router.refresh()
  }

  function Cartao({ lead }: { lead: Lead }) {
    const ocupado = processandoId === lead.id
    const reuniao = proximasReunioes[lead.id]
    return (
      <article
        draggable
        onDragStart={(ev) => { ev.dataTransfer.setData('leadId', lead.id); ev.dataTransfer.effectAllowed = 'move'; setArrastando(lead.id) }}
        onDragEnd={() => { setArrastando(null); setSobre(null) }}
        onClick={() => abrirEdicao(lead)}
        className="rounded-lg border bg-white cursor-pointer select-none"
        style={{ borderColor: 'var(--color-card-border)', opacity: arrastando === lead.id ? 0.35 : ocupado ? 0.65 : 1, boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}
      >
        <div className="p-3 flex flex-col gap-2">
          <p className="text-sm font-bold truncate" style={{ color: 'var(--color-text-primary)' }}>{lead.nome}</p>
          {lead.empresa && <p className="text-xs truncate" style={{ color: 'var(--color-text-muted)' }}>{lead.empresa}</p>}
          <div className="flex flex-wrap items-center gap-1">
            {lead.origem && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[11px] font-semibold" style={{ backgroundColor: '#F1F1F1', color: '#6B7280' }}>{lead.origem}</span>
            )}
            {lead.valor_estimado != null && (
              <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--color-text-primary)' }}>{formatBRL(lead.valor_estimado)}</span>
            )}
          </div>
          {lead.responsavel?.name && <p className="text-[11px] truncate" style={{ color: 'var(--color-text-muted)' }}>{lead.responsavel.name}</p>}
          {reuniao && <p className="text-[11px]" style={{ color: 'var(--color-brand)' }}>Reunião {formatDateTime(reuniao.data_hora)}</p>}

          <div className="flex items-center gap-1 pt-1 border-t" style={{ borderColor: 'var(--color-bg-surface)' }} onClick={(ev) => ev.stopPropagation()}>
            <button type="button" title="Editar" onClick={() => abrirEdicao(lead)} className="p-1 rounded hover:bg-gray-100" style={{ color: 'var(--color-text-muted)' }}><Icon name="pencil" size={14} /></button>
            <button type="button" title="Agendar reunião" onClick={() => setAgendando(lead)} className="p-1 rounded hover:bg-gray-100" style={{ color: 'var(--color-text-muted)' }}><Icon name="calendar" size={14} /></button>
            <button type="button" title="Marcar não confirmado" disabled={ocupado} onClick={() => setNaoConfirmar(lead)} className="p-1 rounded hover:bg-gray-100" style={{ color: 'var(--color-text-muted)' }}><Icon name="eye-off" size={14} /></button>
            <button type="button" title="Excluir" onClick={() => setExcluir(lead)} className="p-1 rounded hover:bg-gray-100 ml-auto" style={{ color: 'var(--color-text-muted)' }}><Icon name="trash" size={14} /></button>
          </div>
        </div>
      </article>
    )
  }

  return (
    <>
      <div className="flex flex-col min-h-[calc(100dvh-5.5rem)] md:min-h-[calc(100dvh-3rem)]">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>CRM</h1>
          <Breadcrumb />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          <SummaryCard icon="users" title="No funil" value={noFunil.length} caption="leads em andamento" />
          <SummaryCard icon="dollar" title="Valor em aberto" value={formatBRL(valorEmAberto)} caption="estimado, leads ativos" delay={60} />
          <SummaryCard icon="check" title="Convertidos" value={convertidos.length} caption="viraram contato" delay={120} />
          <SummaryCard icon="eye-off" title="Não confirmados" value={arquivados.filter((l) => l.etapa === 'nao_confirmado').length} caption="fora do funil" delay={180} />
        </div>

        <div className="app-card p-5 flex flex-col gap-4 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Tabs labels={['Kanban', 'Lista']} step={view === 'kanban' ? 0 : 1} onSelect={(i) => setView(i === 0 ? 'kanban' : 'lista')} />
            <AddButton onClick={abrirNovo} label="Novo lead" />
          </div>

          <SearchField value={busca} onChange={setBusca} placeholder="Pesquisar por nome ou empresa..." />

          {view === 'kanban' ? (
            <div className="overflow-x-auto pb-2 -mx-1 px-1 flex-1 flex flex-col">
              <div className="flex gap-3 flex-1" style={{ minWidth: `${ETAPAS_FUNIL.length * 252}px` }}>
                {ETAPAS_FUNIL.map((etapa) => {
                  const cards = visiveis.filter((l) => l.etapa === etapa.key)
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
                        const alvo = leads.find((l) => l.id === ev.dataTransfer.getData('leadId'))
                        if (alvo) mover(alvo, etapa.key)
                      }}
                    >
                      <header className="flex items-center gap-2 px-3 pt-3 pb-2">
                        <h3 className="text-xs font-bold flex-1" style={{ color: 'var(--color-brand)' }}>{etapa.label}</h3>
                        <span className="text-xs rounded-full px-1.5 py-0.5 font-semibold shrink-0" style={{ backgroundColor: 'color-mix(in srgb, var(--color-brand) 15%, transparent)', color: 'var(--color-brand)' }}>{cards.length}</span>
                      </header>
                      <div className="flex flex-col gap-2 px-2 pb-3 flex-1 min-h-[96px]">
                        {cards.length === 0 && (
                          <p className="text-xs text-center px-2 py-6 rounded-lg border-2 border-dashed" style={{ borderColor: destacar ? 'var(--color-brand)' : 'color-mix(in srgb, var(--color-brand) 35%, transparent)', color: 'var(--color-text-muted)' }}>
                            Arraste um lead até aqui.
                          </p>
                        )}
                        {cards.map((l) => <Cartao key={l.id} lead={l} />)}
                      </div>
                    </section>
                  )
                })}
              </div>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {visiveis.length === 0 && (
                <li className="rounded-xl border border-dashed px-4 py-8 text-center text-sm" style={{ borderColor: 'var(--color-card-border)', color: 'var(--color-text-muted)' }}>Nenhum lead encontrado.</li>
              )}
              {visiveis.map((l) => (
                <li key={l.id} className="flex items-center gap-4 rounded-xl border bg-white px-4 py-3.5" style={{ borderColor: 'var(--color-card-border)' }}>
                  <button type="button" onClick={() => abrirEdicao(l)} className="flex-1 min-w-0 flex items-center gap-4 text-left cursor-pointer">
                    <div className="flex-1 min-w-0">
                      <p className="font-bold truncate" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{l.nome}</p>
                      <p className="text-sm truncate" style={{ color: 'var(--color-text-muted)' }}>{l.empresa ?? '—'} · {ETAPA_LABEL[l.etapa]}</p>
                    </div>
                  </button>
                  {l.valor_estimado != null && <span className="text-sm font-semibold tabular-nums shrink-0">{formatBRL(l.valor_estimado)}</span>}
                </li>
              ))}
            </ul>
          )}

          {arquivados.length > 0 && (
            <div className="pt-2">
              <button type="button" onClick={() => setMostrarArquivados((v) => !v)} className="text-sm font-semibold cursor-pointer" style={{ color: 'var(--color-brand)' }}>
                {mostrarArquivados ? '▾' : '▸'} Fora do funil ({arquivados.length})
              </button>
              {mostrarArquivados && (
                <ul className="flex flex-col gap-2 mt-3">
                  {arquivados.map((l) => (
                    <li key={l.id} className="flex items-center gap-4 rounded-xl border bg-white px-4 py-3.5" style={{ borderColor: 'var(--color-card-border)' }}>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold truncate" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{l.nome}</p>
                        <p className="text-sm truncate" style={{ color: 'var(--color-text-muted)' }}>
                          {l.etapa === 'convertido' ? 'Convertido em contato' : `Não confirmado${l.motivo_nao_confirmado ? ` — ${l.motivo_nao_confirmado}` : ''}`}
                        </p>
                      </div>
                      {l.etapa === 'nao_confirmado' && (
                        <Button type="button" variant="secondary" size="sm" onClick={() => reabrir(l)}>Reabrir</Button>
                      )}
                      {l.etapa === 'convertido' && l.contact_id && (
                        <Button type="button" variant="secondary" size="sm" onClick={() => router.push(`/operacional/contatos/${l.contact_id}`)}>Ver contato</Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      <ModalLead open={modalOpen} onClose={() => setModalOpen(false)} lead={editingLead} responsaveis={responsaveis} companyId={companyId} />

      {agendando && (
        <ModalEvento
          open={!!agendando}
          onClose={() => setAgendando(null)}
          evento={null}
          leadId={agendando.id}
          tituloSugerido={`Reunião com ${agendando.nome}`}
        />
      )}

      <Modal open={!!naoConfirmar} onClose={() => { setNaoConfirmar(null); setMotivo('') }} title="Marcar lead como não confirmado">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="motivo-nao-confirmado" className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>Motivo *</label>
            <textarea
              id="motivo-nao-confirmado"
              rows={3}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ex.: Não respondeu, achou caro, fechou com concorrente…"
              className="w-full rounded-lg border px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]"
              style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', backgroundColor: '#fff' }}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => { setNaoConfirmar(null); setMotivo('') }}>Cancelar</Button>
            <Button type="button" onClick={confirmarNaoConfirmado} disabled={!motivo.trim()}>Confirmar</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!excluir}
        onClose={() => setExcluir(null)}
        onConfirm={confirmarExclusao}
        loading={!!excluir && processandoId === excluir.id}
        title="Excluir lead"
        confirmLabel="Excluir"
        message={<p>Excluir o lead <strong>{excluir?.nome}</strong>?</p>}
      />
    </>
  )
}
