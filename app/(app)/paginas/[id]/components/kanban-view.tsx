'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { AddButton } from '@/components/ui/add-button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Icon } from '@/components/ui/icon'
import { toast } from '@/lib/toast'
import { excluirRegistroAction, moverCartaoAction } from '../../actions'
import type { CustomPage, CustomPageRecord } from '../../queries'
import type { ConfigKanban } from '@/lib/menu-customizado/types'
import { ModalRegistro } from './modal-registro'

interface Props {
  pagina: CustomPage
  companyId: string
  config: ConfigKanban
  registros: CustomPageRecord[]
}

export function KanbanView({ pagina, companyId, config, registros }: Props) {
  const router = useRouter()
  const [arrastando, setArrastando] = useState<string | null>(null)
  const [sobre, setSobre] = useState<string | null>(null)
  const [criandoEm, setCriandoEm] = useState<string | null>(null)
  const [editando, setEditando] = useState<CustomPageRecord | null>(null)
  const [excluindo, setExcluindo] = useState<CustomPageRecord | null>(null)
  const [processando, setProcessando] = useState(false)

  const campos = config.campos ?? []
  const campoTitulo = campos[0]
  const campoValor = config.mostrarValor ? campos.find((c) => c.tipo === 'm') : undefined
  const etapas = config.etapas ?? []

  async function mover(registroId: string, etapaId: string) {
    const r = await moverCartaoAction(registroId, companyId, etapaId)
    if (r.error) { toast.error(r.error); return }
    router.refresh()
  }

  async function confirmarExclusao() {
    if (!excluindo) return
    setProcessando(true)
    const r = await excluirRegistroAction(excluindo.id, companyId)
    setProcessando(false)
    if (r.error) { toast.error(r.error); return }
    toast(`${config.nomeSingular} excluído.`)
    setExcluindo(null)
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-x-auto pb-2 -mx-1 px-1">
        <div className="flex gap-3" style={{ minWidth: `${etapas.length * 252}px` }}>
          {etapas.map((etapa) => {
            const cards = registros.filter((r) => r.etapa === etapa.id)
            const destacar = sobre === etapa.id
            return (
              <section
                key={etapa.id}
                aria-label={etapa.nome}
                className="flex flex-col rounded-xl flex-1 min-w-[240px]"
                style={{
                  backgroundColor: `color-mix(in srgb, var(--color-brand) ${destacar ? 20 : 10}%, transparent)`,
                  border: `2px solid ${destacar ? 'var(--color-brand)' : 'transparent'}`,
                  transition: 'background-color 0.15s, border-color 0.15s',
                }}
                onDragOver={(ev) => { ev.preventDefault(); ev.dataTransfer.dropEffect = 'move'; setSobre(etapa.id) }}
                onDragLeave={(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget as Node)) setSobre(null) }}
                onDrop={(ev) => {
                  ev.preventDefault()
                  setSobre(null)
                  setArrastando(null)
                  const registroId = ev.dataTransfer.getData('registroId')
                  if (registroId) mover(registroId, etapa.id)
                }}
              >
                <header className="flex items-center gap-2 px-3 pt-3 pb-2">
                  <h3 className="text-xs font-bold flex-1" style={{ color: 'var(--color-brand)' }}>{etapa.nome}</h3>
                  <span className="text-xs rounded-full px-1.5 py-0.5 font-semibold shrink-0" style={{ backgroundColor: 'color-mix(in srgb, var(--color-brand) 15%, transparent)', color: 'var(--color-brand)' }}>
                    {cards.length}
                  </span>
                </header>

                <div className="flex flex-col gap-2 px-2 pb-3 flex-1 min-h-[96px]">
                  {cards.length === 0 && (
                    <p className="text-xs text-center px-2 py-6 rounded-lg border-2 border-dashed" style={{ borderColor: destacar ? 'var(--color-brand)' : 'color-mix(in srgb, var(--color-brand) 35%, transparent)', color: 'var(--color-text-muted)' }}>
                      Arraste um cartão até aqui.
                    </p>
                  )}
                  {cards.map((reg) => (
                    <article
                      key={reg.id}
                      draggable
                      onDragStart={(ev) => { ev.dataTransfer.setData('registroId', reg.id); ev.dataTransfer.effectAllowed = 'move'; setArrastando(reg.id) }}
                      onDragEnd={() => { setArrastando(null); setSobre(null) }}
                      onClick={() => setEditando(reg)}
                      className="rounded-lg border bg-white cursor-pointer select-none"
                      style={{
                        borderColor: 'var(--color-card-border)',
                        opacity: arrastando === reg.id ? 0.35 : 1,
                        boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
                      }}
                    >
                      <div className="p-3 flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold truncate" style={{ color: 'var(--color-text-primary)' }}>
                            {campoTitulo ? reg.dados[campoTitulo.id] || '—' : reg.id}
                          </p>
                          {campoValor && <span className="text-xs font-semibold tabular-nums whitespace-nowrap">R$ {reg.dados[campoValor.id] || '0,00'}</span>}
                        </div>
                        <div className="flex items-center gap-1 pt-1 border-t" style={{ borderColor: 'var(--color-bg-surface)' }} onClick={(ev) => ev.stopPropagation()}>
                          <button type="button" title="Editar" onClick={() => setEditando(reg)} className="p-1 rounded hover:bg-gray-100" style={{ color: 'var(--color-text-muted)' }}><Icon name="pencil" size={14} /></button>
                          <button type="button" title="Excluir" onClick={() => setExcluindo(reg)} className="p-1 rounded hover:bg-gray-100 ml-auto" style={{ color: 'var(--color-text-muted)' }}><Icon name="trash" size={14} /></button>
                        </div>
                      </div>
                    </article>
                  ))}
                  <button type="button" onClick={() => setCriandoEm(etapa.id)} className="mt-1 text-xs font-medium rounded-lg py-2 border border-dashed hover:bg-white/60 transition-colors" style={{ color: 'var(--color-brand)', borderColor: 'var(--color-brand)' }}>
                    + Adicionar {config.nomeSingular.toLowerCase()}
                  </button>
                </div>
              </section>
            )
          })}
        </div>
      </div>

      <div className="flex justify-end">
        <AddButton onClick={() => setCriandoEm(etapas[0]?.id ?? null)} label={`Adicionar ${config.nomeSingular.toLowerCase()}`} />
      </div>

      <ModalRegistro
        open={!!criandoEm}
        onClose={() => setCriandoEm(null)}
        pageId={pagina.id}
        companyId={companyId}
        nomeSingular={config.nomeSingular}
        campos={campos}
        etapaInicial={criandoEm ?? undefined}
      />
      <ModalRegistro
        open={!!editando}
        onClose={() => setEditando(null)}
        pageId={pagina.id}
        companyId={companyId}
        nomeSingular={config.nomeSingular}
        campos={campos}
        registro={editando}
      />
      <ConfirmDialog
        open={!!excluindo}
        onClose={() => setExcluindo(null)}
        onConfirm={confirmarExclusao}
        title={`Excluir ${config.nomeSingular.toLowerCase()}`}
        message="Tem certeza que deseja excluir este cartão?"
        confirmLabel="Excluir"
        loading={processando}
      />
    </div>
  )
}
