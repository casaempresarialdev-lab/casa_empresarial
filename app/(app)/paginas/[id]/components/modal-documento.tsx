'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { FileDropZone } from '@/components/ui/file-drop-zone'
import { toast } from '@/lib/toast'
import { enviarDocumentoAction, editarDocumentoAction } from '../../actions'
import type { CustomPageDocument } from '../../queries'

const MAX_FILE_BYTES = 50 * 1024 * 1024

interface Props {
  open: boolean
  onClose: () => void
  pageId: string
  companyId: string
  folderId: string
  documento?: CustomPageDocument | null
}

export function ModalDocumento({ open, onClose, pageId, companyId, folderId, documento }: Props) {
  const router = useRouter()
  const editando = !!documento
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [nome, setNome] = useState('')
  const [invalido, setInvalido] = useState(false)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (open) {
      setArquivo(null)
      setNome(documento?.nome ?? '')
      setInvalido(false)
    }
  }, [open, documento])

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!nome.trim()) { setInvalido(true); toast.error('Informe o nome do documento.'); return }
    setInvalido(false)
    setSalvando(true)

    const fd = new FormData(e.currentTarget)
    fd.set('folder_id', folderId)
    if (arquivo) fd.set('file', arquivo)

    const result = await toast.promise(
      editando ? editarDocumentoAction(documento!.id, companyId, fd) : enviarDocumentoAction(pageId, companyId, fd),
      {
        loading: editando ? 'Salvando documento…' : 'Enviando documento…',
        success: editando ? 'Documento atualizado.' : 'Documento enviado.',
        error: 'Não foi possível salvar o documento.',
      },
    )
    setSalvando(false)
    if (!result.error) { onClose(); router.refresh() }
  }

  return (
    <Modal open={open} onClose={onClose} title={editando ? 'Editar documento' : 'Novo documento'} className="sm:max-w-2xl">
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>Arquivo {!editando && '*'}</p>
          <FileDropZone file={arquivo} onFile={setArquivo} maxBytes={MAX_FILE_BYTES} hint={editando ? 'Deixe em branco para manter o arquivo atual' : 'Qualquer formato'} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="Nome *" name="nome" value={nome} onChange={(e) => { setNome(e.target.value); setInvalido(false) }} invalid={invalido} />
          <Input label="Data" name="data_documento" type="date" defaultValue={documento?.data_documento ?? ''} />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" loading={salvando}>{editando ? 'Salvar' : 'Enviar'}</Button>
        </div>
      </form>
    </Modal>
  )
}
