'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { toast } from '@/lib/toast'
import { criarPastaAction, renomearPastaAction } from '../../actions'
import type { CustomPageFolder } from '../../queries'

interface Props {
  open: boolean
  onClose: () => void
  pageId: string
  companyId: string
  pasta?: CustomPageFolder | null
}

export function ModalPasta({ open, onClose, pageId, companyId, pasta }: Props) {
  const router = useRouter()
  const [nome, setNome] = useState(pasta?.nome ?? '')
  const [salvando, setSalvando] = useState(false)
  const editando = !!pasta

  async function salvar() {
    if (!nome.trim()) { toast.error('Informe o nome da pasta.'); return }
    setSalvando(true)
    const r = editando ? await renomearPastaAction(pasta!.id, companyId, nome) : await criarPastaAction(pageId, companyId, nome)
    setSalvando(false)
    if (r.error) { toast.error(r.error); return }
    toast(editando ? 'Pasta renomeada.' : 'Pasta criada.')
    setNome('')
    onClose()
    router.refresh()
  }

  return (
    <Modal open={open} onClose={onClose} title={editando ? 'Renomear pasta' : 'Nova pasta'}>
      <div className="flex flex-col gap-4">
        <Input label="Nome da pasta" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={60} autoFocus />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="button" onClick={salvar} loading={salvando}>Salvar</Button>
        </div>
      </div>
    </Modal>
  )
}
