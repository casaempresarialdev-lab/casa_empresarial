'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { toast } from '@/lib/toast'
import { salvarConfigAction } from '../../actions'
import type { CustomPage } from '../../queries'
import type { LinkTexto, ConfigTexto } from '@/lib/menu-customizado/types'

interface Props {
  open: boolean
  onClose: () => void
  pagina: CustomPage
  companyId: string
  config: ConfigTexto
}

export function ModalConfigurarTexto({ open, onClose, pagina, companyId, config }: Props) {
  const router = useRouter()
  const [titulo, setTitulo] = useState(config.titulo)
  const [texto, setTexto] = useState(config.texto)
  const [links, setLinks] = useState<LinkTexto[]>(config.links)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (open) { setTitulo(config.titulo); setTexto(config.texto); setLinks(config.links) }
  }, [open, config])

  function addLink() {
    setLinks((l) => [...l, { nome: '', url: '' }])
  }

  function updateLink(i: number, patch: Partial<LinkTexto>) {
    setLinks((l) => l.map((link, idx) => idx === i ? { ...link, ...patch } : link))
  }

  function removeLink(i: number) {
    setLinks((l) => l.filter((_, idx) => idx !== i))
  }

  async function salvar() {
    if (links.some((l) => !l.nome.trim() || !l.url.trim())) { toast.error('Preencha nome e link de todos os itens, ou remova os vazios.'); return }
    if (links.some((l) => !/^https?:\/\//.test(l.url))) { toast.error('Os links devem começar com http:// ou https://.'); return }
    setSalvando(true)
    const r = await salvarConfigAction(pagina.id, companyId, { titulo, texto, links })
    setSalvando(false)
    if (r.error) { toast.error(r.error); return }
    toast('Configuração salva.')
    onClose()
    router.refresh()
  }

  return (
    <Modal open={open} onClose={onClose} title="Configurar página" className="sm:max-w-2xl">
      <div className="flex flex-col gap-4">
        <Input label="Título" value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={80} />

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>Texto</label>
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={8}
            maxLength={5000}
            className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2"
            style={{ borderColor: 'var(--color-bg-surface)' }}
          />
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>Links úteis</p>
          {links.map((link, i) => (
            <div key={i} className="flex items-center gap-2">
              <div className="w-40 shrink-0">
                <Input value={link.nome} onChange={(e) => updateLink(i, { nome: e.target.value })} placeholder="Nome" />
              </div>
              <div className="flex-1">
                <Input value={link.url} onChange={(e) => updateLink(i, { url: e.target.value })} placeholder="https://..." />
              </div>
              <IconButton icon="trash" label="Remover link" tone="danger" onClick={() => removeLink(i)} />
            </div>
          ))}
          <Button type="button" variant="secondary" size="sm" onClick={addLink}>+ Adicionar link</Button>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="button" onClick={salvar} loading={salvando}>Salvar</Button>
        </div>
      </div>
    </Modal>
  )
}
