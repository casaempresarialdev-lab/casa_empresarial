'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Icon } from '@/components/ui/icon'
import { ListItem, ListEmpty } from '@/components/ui/list-item'
import { AddButton } from '@/components/ui/add-button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { toast } from '@/lib/toast'
import { excluirPastaAction, excluirDocumentoAction, getSignedUrlDocumentoAction } from '../../actions'
import type { CustomPage, CustomPageFolder, CustomPageDocument } from '../../queries'
import { ModalPasta } from './modal-pasta'
import { ModalDocumento } from './modal-documento'

function formatDate(iso: string | null) {
  if (!iso) return null
  const [ano, mes, dia] = iso.split('-')
  return `${dia}/${mes}/${ano}`
}

interface Props {
  pagina: CustomPage
  companyId: string
  pastas: CustomPageFolder[]
  documentos: CustomPageDocument[]
}

export function DocsView({ pagina, companyId, pastas, documentos }: Props) {
  const router = useRouter()
  const [pastaAbertaId, setPastaAbertaId] = useState<string | null>(null)
  const [criandoPasta, setCriandoPasta] = useState(false)
  const [editandoPasta, setEditandoPasta] = useState<CustomPageFolder | null>(null)
  const [excluindoPasta, setExcluindoPasta] = useState<CustomPageFolder | null>(null)
  const [criandoDoc, setCriandoDoc] = useState(false)
  const [editandoDoc, setEditandoDoc] = useState<CustomPageDocument | null>(null)
  const [excluindoDoc, setExcluindoDoc] = useState<CustomPageDocument | null>(null)
  const [processando, setProcessando] = useState(false)
  const [baixandoId, setBaixandoId] = useState<string | null>(null)

  const pastaAberta = pastas.find((p) => p.id === pastaAbertaId) ?? null

  async function confirmarExclusaoPasta() {
    if (!excluindoPasta) return
    setProcessando(true)
    const r = await excluirPastaAction(excluindoPasta.id, companyId)
    setProcessando(false)
    if (r.error) { toast.error(r.error); return }
    toast('Pasta excluída.')
    setExcluindoPasta(null)
    if (pastaAbertaId === excluindoPasta.id) setPastaAbertaId(null)
    router.refresh()
  }

  async function confirmarExclusaoDoc() {
    if (!excluindoDoc) return
    setProcessando(true)
    const r = await excluirDocumentoAction(excluindoDoc.id, companyId)
    setProcessando(false)
    if (r.error) { toast.error(r.error); return }
    toast('Documento excluído.')
    setExcluindoDoc(null)
    router.refresh()
  }

  async function baixar(doc: CustomPageDocument) {
    setBaixandoId(doc.id)
    const r = await getSignedUrlDocumentoAction(doc.id, companyId)
    setBaixandoId(null)
    if (r.error || !r.url) { toast.error(r.error ?? 'Não foi possível abrir o documento.'); return }
    window.open(r.url, '_blank')
  }

  if (!pastaAberta) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex justify-end">
          <AddButton onClick={() => setCriandoPasta(true)} label="Nova pasta" />
        </div>
        <ul className="flex flex-col gap-2">
          {pastas.length === 0 && <ListEmpty>Nenhuma pasta criada ainda.</ListEmpty>}
          {pastas.map((pasta) => {
            const qtd = documentos.filter((d) => d.folder_id === pasta.id).length
            return (
              <ListItem
                key={pasta.id}
                icon="folder"
                title={pasta.nome}
                subtitle={qtd === 0 ? 'Vazia' : `${qtd} ${qtd === 1 ? 'documento' : 'documentos'}`}
                onClick={() => setPastaAbertaId(pasta.id)}
                actionsLabel={pasta.nome}
                actions={[
                  { icon: 'pencil', label: 'Renomear', onClick: () => setEditandoPasta(pasta) },
                  { icon: 'trash', label: 'Excluir', onClick: () => setExcluindoPasta(pasta), tone: 'danger' },
                ]}
              />
            )
          })}
        </ul>

        <ModalPasta open={criandoPasta} onClose={() => setCriandoPasta(false)} pageId={pagina.id} companyId={companyId} />
        <ModalPasta open={!!editandoPasta} onClose={() => setEditandoPasta(null)} pageId={pagina.id} companyId={companyId} pasta={editandoPasta} />
        <ConfirmDialog
          open={!!excluindoPasta}
          onClose={() => setExcluindoPasta(null)}
          onConfirm={confirmarExclusaoPasta}
          title="Excluir pasta"
          message={<>Excluir a pasta <strong>{excluindoPasta?.nome}</strong>? Os documentos dentro dela também serão excluídos.</>}
          confirmLabel="Excluir"
          loading={processando}
        />
      </div>
    )
  }

  const docsDaPasta = documentos.filter((d) => d.folder_id === pastaAberta.id)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => setPastaAbertaId(null)} className="inline-flex items-center h-8 px-1.5 -ml-1.5 rounded-lg transition-colors hover:bg-gray-50" style={{ color: 'var(--color-text-muted)' }} aria-label="Voltar">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
        </button>
        <Icon name="folder" size={16} />
        <h3 className="text-sm font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{pastaAberta.nome}</h3>
      </div>

      <div className="flex justify-end">
        <AddButton onClick={() => setCriandoDoc(true)} label="Adicionar documento" />
      </div>

      <ul className="flex flex-col gap-2">
        {docsDaPasta.length === 0 && <ListEmpty>Nenhum documento nesta pasta ainda.</ListEmpty>}
        {docsDaPasta.map((doc) => (
          <ListItem
            key={doc.id}
            icon="file"
            title={doc.nome}
            subtitle={formatDate(doc.data_documento) ? `Data: ${formatDate(doc.data_documento)}` : undefined}
            actionsLabel={doc.nome}
            actions={[
              { icon: 'download', label: 'Baixar', onClick: () => baixar(doc), disabled: baixandoId === doc.id },
              { icon: 'pencil', label: 'Editar', onClick: () => setEditandoDoc(doc) },
              { icon: 'trash', label: 'Excluir', onClick: () => setExcluindoDoc(doc), tone: 'danger' },
            ]}
          />
        ))}
      </ul>

      <ModalDocumento open={criandoDoc} onClose={() => setCriandoDoc(false)} pageId={pagina.id} companyId={companyId} folderId={pastaAberta.id} />
      <ModalDocumento open={!!editandoDoc} onClose={() => setEditandoDoc(null)} pageId={pagina.id} companyId={companyId} folderId={pastaAberta.id} documento={editandoDoc} />
      <ConfirmDialog
        open={!!excluindoDoc}
        onClose={() => setExcluindoDoc(null)}
        onConfirm={confirmarExclusaoDoc}
        title="Excluir documento"
        message="Tem certeza que deseja excluir este documento?"
        confirmLabel="Excluir"
        loading={processando}
      />
    </div>
  )
}
