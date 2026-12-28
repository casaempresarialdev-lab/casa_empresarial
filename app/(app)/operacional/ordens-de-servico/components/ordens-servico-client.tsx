'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { AddButton } from '@/components/ui/add-button'
import { SearchField } from '@/components/ui/filter-select'
import { Icon } from '@/components/ui/icon'
import { toast } from '@/lib/toast'
import { moverEtapaAction } from '../actions'
import { indiceEtapa, objetivoEtapa, type Etapa } from '../etapas'
import type { ServiceOrder } from '../queries'
import { Selo, brl, numOrdem } from './os-ui'

interface Props {
  orders: ServiceOrder[]
  etapas: Etapa[]
  companyId: string
}

// Ordens de serviço: quadro com as etapas do processo (ver etapas.ts e Operacional › Configurações).
// Visual do protótipo: coluna em cartão branco, numerada, com o objetivo da etapa; o cartão da
// ordem mostra número · cliente, valor e a seta ‹, que só volta etapa. Para a frente, cada etapa
// tem a própria ação na página da ordem: arrastar para a frente só abre a página.
export function OrdensServicoClient({ orders, etapas, companyId }: Props) {
  const router = useRouter()
  const [processandoId, setProcessandoId] = useState<string | null>(null)
  const [arrastando, setArrastando] = useState<string | null>(null)
  const [sobre, setSobre] = useState<string | null>(null)
  const [busca, setBusca] = useState('')

  // Colunas: as etapas ativas; uma inativa só aparece enquanto ainda tiver alguma ordem nela
  const colunas = etapas.filter((x) => x.ativo || orders.some((o) => o.etapa === x.key))

  const q = busca.trim().toLowerCase()
  const visiveis = orders.filter((o) => !q || (o.cliente?.nome ?? '').toLowerCase().includes(q) || String(o.numero).includes(q))

  const abrir = (o: ServiceOrder) => router.push(`/operacional/ordens-de-servico/${o.id}`)

  async function mover(order: ServiceOrder, novaEtapa: string) {
    if (order.etapa === novaEtapa) return
    // Avançando, cada etapa resolve o que falta e avança sozinha: abre a página da ordem
    if (indiceEtapa(etapas, novaEtapa) > indiceEtapa(etapas, order.etapa)) { abrir(order); return }
    setProcessandoId(order.id)
    const r = await moverEtapaAction(order.id, companyId, novaEtapa)
    setProcessandoId(null)
    if ('error' in r) { toast.error(r.error ?? 'Não foi possível mover a ordem.'); return }
    toast(`Ordem ${numOrdem(order.numero)} voltou para ${etapas.find((e) => e.key === novaEtapa)?.label ?? 'a etapa anterior'}.`)
    router.refresh()
  }

  return (
    <div className="flex flex-col min-h-[calc(100dvh-5.5rem)] md:min-h-[calc(100dvh-3rem)]">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Ordens de Serviço</h1>
        <Breadcrumb />
      </div>

      <div className="flex flex-col gap-4 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
            {orders.length} {orders.length === 1 ? 'cartão' : 'cartões'}
          </p>
          <div className="flex flex-wrap gap-2">
            <AddButton onClick={() => router.push('/operacional/ordens-de-servico/nova-coluna')} label="Nova coluna" />
            <AddButton onClick={() => router.push('/operacional/ordens-de-servico/nova')} label="Nova ordem" />
          </div>
        </div>

        <SearchField value={busca} onChange={setBusca} placeholder="Pesquisar por cliente ou número..." />

        <div className="overflow-x-auto pb-3 -mx-1 px-1 flex-1 flex flex-col">
          <div className="flex gap-3 flex-1 items-stretch" style={{ minWidth: `${colunas.length * 244}px` }}>
            {colunas.map((etapa, n) => {
              const cards = visiveis.filter((o) => o.etapa === etapa.key)
              const destacar = sobre === etapa.key
              const anterior = n > 0 ? colunas[n - 1] : null
              return (
                <section
                  key={etapa.key}
                  aria-label={etapa.label}
                  className="flex flex-col gap-3 rounded-2xl bg-white p-3 flex-1 min-w-[232px]"
                  style={{
                    border: `2px solid ${destacar ? 'var(--color-brand)' : 'transparent'}`,
                    boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
                    transition: 'border-color 0.15s',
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
                  <header className="flex flex-col gap-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>
                        {n + 1}. {etapa.label}
                        {!etapa.ativo && <span className="ml-1.5 text-xs font-semibold" style={{ color: 'var(--color-text-muted)' }}>· inativa</span>}
                      </h3>
                      <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold shrink-0" style={{ backgroundColor: '#F3F4F6', color: 'var(--color-text-secondary)' }}>
                        {cards.length}
                      </span>
                    </div>
                    <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Objetivo: {objetivoEtapa(etapa.key)}</p>
                  </header>

                  {cards.length === 0 ? (
                    <div className="flex flex-col gap-2">
                      <div className="flex flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed py-6" style={{ borderColor: destacar ? 'var(--color-brand)' : 'var(--color-card-border)', color: 'var(--color-text-muted)' }}>
                        <Icon name="inbox" size={26} />
                        <span className="text-sm">Vazio</span>
                      </div>
                      <p className="rounded-xl border-2 border-dashed px-2 py-3 text-center text-xs" style={{ borderColor: 'var(--color-card-border)', color: 'var(--color-text-muted)' }}>
                        Nada nesta etapa
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {cards.map((o) => {
                        const ocupado = processandoId === o.id
                        return (
                          <article
                            key={o.id}
                            draggable
                            onDragStart={(ev) => { ev.dataTransfer.setData('ordemId', o.id); ev.dataTransfer.effectAllowed = 'move'; setArrastando(o.id) }}
                            onDragEnd={() => { setArrastando(null); setSobre(null) }}
                            onClick={() => abrir(o)}
                            className="rounded-xl border bg-white p-3 flex flex-col gap-1 cursor-pointer select-none hover:bg-gray-50"
                            style={{
                              borderColor: 'var(--color-card-border)',
                              opacity: arrastando === o.id ? 0.35 : ocupado ? 0.65 : o.cancelada ? 0.55 : 1,
                            }}
                          >
                            <p className="text-sm font-bold break-words" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>
                              {numOrdem(o.numero)} · {o.cliente?.nome ?? 'Sem cliente'}
                            </p>
                            <p className="text-sm tabular-nums" style={{ color: 'var(--color-text-primary)' }}>{brl(o.valor_total)}</p>
                            {o.cancelada && <span><Selo texto="Cancelada" fundo="#FEE2E2" cor="#B91C1C" /></span>}
                            {anterior && (
                              <div className="pt-1">
                                <button
                                  type="button"
                                  onClick={(ev) => { ev.stopPropagation(); mover(o, anterior.key) }}
                                  disabled={ocupado}
                                  aria-label={`Voltar a ordem ${numOrdem(o.numero)} para ${anterior.label}`}
                                  title={`Voltar para ${anterior.label}`}
                                  className="w-8 h-8 rounded-lg border flex items-center justify-center transition-colors hover:bg-[var(--color-brand-light)] disabled:opacity-50"
                                  style={{ borderColor: 'var(--color-brand)', color: 'var(--color-brand)' }}
                                >
                                  <Icon name="chevron-left" size={14} />
                                </button>
                              </div>
                            )}
                          </article>
                        )
                      })}
                    </div>
                  )}
                </section>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
