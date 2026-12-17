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
import type { CustomPage } from '../../queries'
import { TIPO_CAMPO_LABEL, TIPOS_CAMPO, novoId, type CampoCustomizado, type ConfigLista } from '@/lib/menu-customizado/types'

interface Props {
  open: boolean
  onClose: () => void
  pagina: CustomPage
  companyId: string
  config: ConfigLista
}

export function ModalConfigurarCampos({ open, onClose, pagina, companyId, config }: Props) {
  const router = useRouter()
  const [nomeSingular, setNomeSingular] = useState(config.nomeSingular)
  const [campos, setCampos] = useState<CampoCustomizado[]>(config.campos)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (open) { setNomeSingular(config.nomeSingular); setCampos(config.campos) }
  }, [open, config])

  function addCampo() {
    setCampos((c) => [...c, { id: novoId(), nome: '', tipo: 't', obrigatorio: false }])
  }

  function updateCampo(id: string, patch: Partial<CampoCustomizado>) {
    setCampos((c) => c.map((campo) => campo.id === id ? { ...campo, ...patch } : campo))
  }

  function removeCampo(id: string) {
    setCampos((c) => c.filter((campo) => campo.id !== id))
  }

  async function salvar() {
    if (!nomeSingular.trim()) { toast.error('Informe o nome do registro.'); return }
    if (campos.length === 0) { toast.error('Crie pelo menos um campo.'); return }
    if (campos.some((c) => !c.nome.trim())) { toast.error('Preencha o nome de todos os campos.'); return }
    setSalvando(true)
    const r = await salvarConfigAction(pagina.id, companyId, { nomeSingular, campos })
    setSalvando(false)
    if (r.error) { toast.error(r.error); return }
    toast('Configuração salva.')
    onClose()
    router.refresh()
  }

  return (
    <Modal open={open} onClose={onClose} title="Configurar campos" className="sm:max-w-2xl">
      <div className="flex flex-col gap-4">
        <Input label="Nome de um registro (singular)" value={nomeSingular} onChange={(e) => setNomeSingular(e.target.value)} maxLength={40} placeholder="Ex: Cliente, Produto, Tarefa" />

        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>Campos</p>
          {campos.map((campo) => (
            <div key={campo.id} className="flex flex-col gap-2 p-3 rounded-lg border" style={{ borderColor: 'var(--color-card-border)' }}>
              <div className="flex items-start gap-2">
                <div className="flex-1">
                  <Input value={campo.nome} onChange={(e) => updateCampo(campo.id, { nome: e.target.value })} placeholder="Nome do campo" />
                </div>
                <div className="w-36 shrink-0">
                  <Select value={campo.tipo} onChange={(e) => updateCampo(campo.id, { tipo: e.target.value as CampoCustomizado['tipo'] })} options={TIPOS_CAMPO.map((t) => ({ value: t, label: TIPO_CAMPO_LABEL[t] }))} />
                </div>
                <IconButton icon="trash" label="Remover campo" tone="danger" onClick={() => removeCampo(campo.id)} />
              </div>
              {campo.tipo === 'e' && (
                <Input
                  value={(campo.opcoes ?? []).join(', ')}
                  onChange={(e) => updateCampo(campo.id, { opcoes: e.target.value.split(',').map((o) => o.trim()).filter(Boolean) })}
                  placeholder="Opções separadas por vírgula"
                />
              )}
              <label className="flex items-center gap-2 text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                <input type="checkbox" checked={campo.obrigatorio} onChange={(e) => updateCampo(campo.id, { obrigatorio: e.target.checked })} />
                Obrigatório
              </label>
            </div>
          ))}
          <Button type="button" variant="secondary" size="sm" onClick={addCampo}>+ Adicionar campo</Button>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="button" onClick={salvar} loading={salvando}>Salvar</Button>
        </div>
      </div>
    </Modal>
  )
}
