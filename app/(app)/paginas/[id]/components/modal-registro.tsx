'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { toast } from '@/lib/toast'
import { criarRegistroAction, editarRegistroAction } from '../../actions'
import type { CustomPageRecord } from '../../queries'
import type { CampoCustomizado } from '@/lib/menu-customizado/types'

interface Props {
  open: boolean
  onClose: () => void
  pageId: string
  companyId: string
  nomeSingular: string
  campos: CampoCustomizado[]
  registro?: CustomPageRecord | null
  etapaInicial?: string
}

export function ModalRegistro({ open, onClose, pageId, companyId, nomeSingular, campos, registro, etapaInicial }: Props) {
  const router = useRouter()
  const [dados, setDados] = useState<Record<string, string>>(() => registro?.dados ?? {})
  const [salvando, setSalvando] = useState(false)
  const editando = !!registro

  function set(campoId: string, valor: string) {
    setDados((d) => ({ ...d, [campoId]: valor }))
  }

  async function salvar() {
    for (const campo of campos) {
      if (campo.obrigatorio && !dados[campo.id]?.trim()) {
        toast.error(`Preencha o campo "${campo.nome}".`)
        return
      }
    }
    setSalvando(true)
    const r = editando
      ? await editarRegistroAction(registro!.id, companyId, dados)
      : await criarRegistroAction(pageId, companyId, dados, etapaInicial)
    setSalvando(false)
    if (r.error) { toast.error(r.error); return }
    toast(editando ? `${nomeSingular} atualizado.` : `${nomeSingular} criado.`)
    onClose()
    setDados({})
    router.refresh()
  }

  return (
    <Modal open={open} onClose={() => { onClose(); setDados(registro?.dados ?? {}) }} title={editando ? `Editar ${nomeSingular.toLowerCase()}` : `Novo ${nomeSingular.toLowerCase()}`}>
      <div className="flex flex-col gap-4">
        {campos.map((campo) => {
          if (campo.tipo === 'l') {
            return (
              <div key={campo.id} className="flex flex-col gap-1">
                <label className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                  {campo.nome}{campo.obrigatorio && ' *'}
                </label>
                <textarea
                  value={dados[campo.id] ?? ''}
                  onChange={(e) => set(campo.id, e.target.value)}
                  rows={4}
                  className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2"
                  style={{ borderColor: 'var(--color-bg-surface)' }}
                />
              </div>
            )
          }
          if (campo.tipo === 'e') {
            return (
              <Select
                key={campo.id}
                label={`${campo.nome}${campo.obrigatorio ? ' *' : ''}`}
                value={dados[campo.id] ?? ''}
                onChange={(e) => set(campo.id, e.target.value)}
                placeholder="Selecione..."
                options={(campo.opcoes ?? []).map((o) => ({ value: o, label: o }))}
              />
            )
          }
          return (
            <Input
              key={campo.id}
              label={`${campo.nome}${campo.obrigatorio ? ' *' : ''}`}
              type={campo.tipo === 'n' || campo.tipo === 'm' ? 'text' : campo.tipo === 'd' ? 'date' : 'text'}
              inputMode={campo.tipo === 'n' || campo.tipo === 'm' ? 'decimal' : undefined}
              value={dados[campo.id] ?? ''}
              onChange={(e) => set(campo.id, e.target.value)}
              placeholder={campo.tipo === 'm' ? '0,00' : undefined}
            />
          )
        })}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="button" onClick={salvar} loading={salvando}>Salvar</Button>
        </div>
      </div>
    </Modal>
  )
}
