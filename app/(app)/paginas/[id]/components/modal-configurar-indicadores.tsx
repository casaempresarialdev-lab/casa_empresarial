'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { toast } from '@/lib/toast'
import { salvarConfigAction } from '../../actions'
import type { CustomPage, PaginaParaIndicador } from '../../queries'
import { novoId, type Indicador, type ConfigPainel } from '@/lib/menu-customizado/types'

interface Props {
  open: boolean
  onClose: () => void
  pagina: CustomPage
  companyId: string
  config: ConfigPainel
  paginasIndicador: PaginaParaIndicador[]
}

const FONTES = [
  { value: 'manual', label: 'Valor digitado' },
  { value: 'contagem', label: 'Contagem de registros de outra página' },
  { value: 'soma', label: 'Soma de um campo de outra página' },
]

export function ModalConfigurarIndicadores({ open, onClose, pagina, companyId, config, paginasIndicador }: Props) {
  const router = useRouter()
  const [indicadores, setIndicadores] = useState<Indicador[]>(config.indicadores)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => { if (open) setIndicadores(config.indicadores) }, [open, config])

  function addIndicador() {
    setIndicadores((lista) => [...lista, { id: novoId(), nome: '', fonte: 'manual' }])
  }

  function update(id: string, patch: Partial<Indicador>) {
    setIndicadores((lista) => lista.map((ind) => ind.id === id ? { ...ind, ...patch } : ind))
  }

  function remove(id: string) {
    setIndicadores((lista) => lista.filter((ind) => ind.id !== id))
  }

  async function salvar() {
    if (indicadores.some((i) => !i.nome.trim())) { toast.error('Preencha o nome de todos os indicadores.'); return }
    if (indicadores.some((i) => i.fonte !== 'manual' && !i.paginaRefId)) { toast.error('Escolha a página de origem de todos os indicadores calculados.'); return }
    if (indicadores.some((i) => i.fonte === 'soma' && !i.campoRefId)) { toast.error('Escolha o campo a somar em todos os indicadores de soma.'); return }
    setSalvando(true)
    const r = await salvarConfigAction(pagina.id, companyId, { indicadores })
    setSalvando(false)
    if (r.error) { toast.error(r.error); return }
    toast('Configuração salva.')
    onClose()
    router.refresh()
  }

  return (
    <Modal open={open} onClose={onClose} title="Configurar indicadores" className="sm:max-w-2xl">
      <div className="flex flex-col gap-4">
        {indicadores.map((ind) => {
          const paginaRef = paginasIndicador.find((p) => p.id === ind.paginaRefId)
          return (
            <div key={ind.id} className="flex flex-col gap-2 p-3 rounded-lg border" style={{ borderColor: 'var(--color-card-border)' }}>
              <div className="flex items-start gap-2">
                <div className="flex-1">
                  <Input value={ind.nome} onChange={(e) => update(ind.id, { nome: e.target.value })} placeholder="Nome do indicador" />
                </div>
                <IconButton icon="trash" label="Remover indicador" tone="danger" onClick={() => remove(ind.id)} />
              </div>
              <Select value={ind.fonte} onChange={(e) => update(ind.id, { fonte: e.target.value as Indicador['fonte'], paginaRefId: undefined, campoRefId: undefined })} options={FONTES} />

              {ind.fonte === 'manual' && (
                <Input label="Valor" type="number" value={ind.valorManual ?? ''} onChange={(e) => update(ind.id, { valorManual: parseFloat(e.target.value) || 0 })} />
              )}

              {(ind.fonte === 'contagem' || ind.fonte === 'soma') && (
                <Select
                  label="Página de origem"
                  value={ind.paginaRefId ?? ''}
                  onChange={(e) => update(ind.id, { paginaRefId: e.target.value, campoRefId: undefined })}
                  placeholder="Selecione..."
                  options={paginasIndicador.map((p) => ({ value: p.id, label: p.nome }))}
                />
              )}

              {ind.fonte === 'soma' && (
                <Select
                  label="Campo a somar"
                  value={ind.campoRefId ?? ''}
                  onChange={(e) => update(ind.id, { campoRefId: e.target.value })}
                  placeholder="Selecione..."
                  options={(paginaRef?.campos ?? []).map((c) => ({ value: c.id, label: c.nome }))}
                />
              )}

              <Input label="Observação (opcional)" value={ind.nota ?? ''} onChange={(e) => update(ind.id, { nota: e.target.value })} maxLength={80} />
            </div>
          )
        })}
        <Button type="button" variant="secondary" size="sm" onClick={addIndicador}>+ Adicionar indicador</Button>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="button" onClick={salvar} loading={salvando}>Salvar</Button>
        </div>
      </div>
    </Modal>
  )
}
