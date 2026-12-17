'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ListItem, ListEmpty } from '@/components/ui/list-item'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { toast } from '@/lib/toast'
import { excluirPaginaAction } from '../../paginas/actions'
import { TIPOS_PAGINA, GRUPOS_MENU, type GrupoMenu, type TipoPagina } from '@/lib/menu-customizado/types'

type Pagina = { id: string; nome: string; tipo: TipoPagina; grupo: GrupoMenu }

export function PaginasCriadas({ paginas, companyId }: { paginas: Pagina[]; companyId: string }) {
  const router = useRouter()
  const [excluindo, setExcluindo] = useState<Pagina | null>(null)
  const [processando, setProcessando] = useState(false)

  const labelGrupo = (g: GrupoMenu) => GRUPOS_MENU.find((x) => x.key === g)?.label ?? g

  async function confirmar() {
    if (!excluindo) return
    setProcessando(true)
    const r = await excluirPaginaAction(excluindo.id, companyId)
    setProcessando(false)
    if (r.error) { toast.error(r.error); return }
    toast('Página excluída.')
    setExcluindo(null)
    router.refresh()
  }

  return (
    <div className="app-card p-5 flex flex-col gap-4">
      <div>
        <p className="text-sm font-semibold" style={{ color: 'var(--color-sidebar-text)' }}>Páginas criadas no menu lateral</p>
        <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-muted)' }}>Para criar uma página nova, use "+ Adicionar página" no final de cada área do menu.</p>
      </div>
      <ul className="flex flex-col gap-2">
        {paginas.length === 0 && <ListEmpty>Nenhuma página customizada criada ainda.</ListEmpty>}
        {paginas.map((p) => (
          <ListItem
            key={p.id}
            icon="file"
            title={p.nome}
            subtitle={`${TIPOS_PAGINA[p.tipo].label} · ${labelGrupo(p.grupo)}`}
            onClick={() => router.push(`/paginas/${p.id}`)}
            actionsLabel={p.nome}
            actions={[
              { icon: 'eye', label: 'Abrir', onClick: () => router.push(`/paginas/${p.id}`) },
              { icon: 'trash', label: 'Excluir', onClick: () => setExcluindo(p), tone: 'danger' },
            ]}
          />
        ))}
      </ul>

      <ConfirmDialog
        open={!!excluindo}
        onClose={() => setExcluindo(null)}
        onConfirm={confirmar}
        title="Excluir página"
        message={<>Excluir a página <strong>{excluindo?.nome}</strong>? Tudo o que está nela também será excluído, e ela sai do menu lateral.</>}
        confirmLabel="Excluir"
        loading={processando}
      />
    </div>
  )
}
