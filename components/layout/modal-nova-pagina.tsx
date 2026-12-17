'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Icon, type IconName } from '@/components/ui/icon'
import { toast } from '@/lib/toast'
import { criarPaginaAction } from '@/app/(app)/paginas/actions'
import { TIPOS_PAGINA, type GrupoMenu, type TipoPagina } from '@/lib/menu-customizado/types'

const ICONE_TIPO: Record<TipoPagina, IconName> = {
  lista: 'file',
  kanban: 'grid',
  form: 'check',
  painel: 'chart',
  docs: 'folder',
  texto: 'file',
}

interface Props {
  open: boolean
  onClose: () => void
  grupo: GrupoMenu | null
  companyId: string
}

export function ModalNovaPagina({ open, onClose, grupo, companyId }: Props) {
  const router = useRouter()
  const [tipo, setTipo] = useState<TipoPagina | null>(null)
  const [nome, setNome] = useState('')
  const [criando, setCriando] = useState(false)

  useEffect(() => {
    if (open) { setTipo(null); setNome('') }
  }, [open])

  async function criar() {
    if (!grupo || !tipo) return
    if (!nome.trim()) { toast.error('Informe o nome da página.'); return }
    setCriando(true)
    const r = await criarPaginaAction(companyId, grupo, tipo, nome)
    setCriando(false)
    if (r.error || !r.id) { toast.error(r.error ?? 'Não foi possível criar a página.'); return }
    toast('Página criada.')
    onClose()
    router.push(`/paginas/${r.id}`)
  }

  return (
    <Modal open={open} onClose={onClose} title="Nova página" description="Escolha o tipo e dê um nome para a página" className="sm:max-w-xl">
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {(Object.keys(TIPOS_PAGINA) as TipoPagina[]).map((t) => {
            const info = TIPOS_PAGINA[t]
            const selecionado = tipo === t
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTipo(t)}
                className="flex items-start gap-3 p-3 rounded-xl border text-left transition-colors"
                style={{
                  borderColor: selecionado ? 'var(--color-brand)' : 'var(--color-card-border)',
                  backgroundColor: selecionado ? 'var(--color-brand-light)' : 'white',
                }}
              >
                <span className="shrink-0 w-9 h-9 rounded-lg flex items-center justify-center" style={{ backgroundColor: 'var(--color-brand-light)', color: 'var(--color-brand)' }}>
                  <Icon name={ICONE_TIPO[t]} size={18} />
                </span>
                <span>
                  <span className="block text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>{info.label}</span>
                  <span className="block text-xs mt-0.5" style={{ color: 'var(--color-text-muted)' }}>{info.descricao}</span>
                </span>
              </button>
            )
          })}
        </div>

        <Input label="Nome da página" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={60} placeholder="Ex: Fornecedores, Funil de vendas..." />

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="button" onClick={criar} loading={criando} disabled={!tipo}>Criar página</Button>
        </div>
      </div>
    </Modal>
  )
}
