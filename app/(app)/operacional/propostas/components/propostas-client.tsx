'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { ListItem, ListEmpty } from '@/components/ui/list-item'
import { AddButton } from '@/components/ui/add-button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { toast } from '@/lib/toast'
import { excluirModeloAction, duplicarModeloAction } from '../actions'
import type { ProposalTemplate } from '../queries'

interface Props {
  companyId: string
  templates: ProposalTemplate[]
}

export function PropostasClient({ companyId, templates }: Props) {
  const router = useRouter()
  const [excluindo, setExcluindo] = useState<ProposalTemplate | null>(null)
  const [processando, setProcessando] = useState(false)

  async function duplicar(t: ProposalTemplate) {
    const r = await toast.promise(duplicarModeloAction(companyId, t.id), {
      loading: 'Duplicando modelo…', success: 'Modelo duplicado.', error: 'Não foi possível duplicar o modelo.',
    })
    if (!('error' in r)) router.refresh()
  }

  async function confirmarExclusao() {
    if (!excluindo) return
    setProcessando(true)
    const r = await toast.promise(excluirModeloAction(companyId, excluindo.id), {
      loading: 'Excluindo modelo…', success: 'Modelo excluído.', error: 'Não foi possível excluir o modelo.',
    })
    setProcessando(false)
    setExcluindo(null)
    if (!('error' in r)) router.refresh()
  }

  return (
    <>
      <div className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>
            Proposta
          </h1>
          <Breadcrumb />
        </div>
      </div>

      <div className="app-card p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>
              Modelos de proposta
            </h2>
            <p className="text-sm mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
              Monte modelos reutilizáveis por blocos para enviar propostas comerciais.
            </p>
          </div>
          <AddButton onClick={() => router.push('/operacional/propostas/nova')} label="Novo modelo" />
        </div>

        <ul className="flex flex-col gap-3">
          {templates.length === 0 && <ListEmpty>Nenhum modelo de proposta criado ainda.</ListEmpty>}
          {templates.map((t) => (
            <ListItem
              key={t.id}
              icon="file"
              title={t.nome}
              subtitle={`${t.blocos.length} ${t.blocos.length === 1 ? 'bloco' : 'blocos'}`}
              onClick={() => router.push(`/operacional/propostas/${t.id}`)}
              actionsLabel={t.nome}
              actions={[
                { icon: 'pencil', label: 'Editar', onClick: () => router.push(`/operacional/propostas/${t.id}`) },
                { icon: 'share', label: 'Duplicar', onClick: () => duplicar(t) },
                { icon: 'trash', label: 'Excluir', tone: 'danger', onClick: () => setExcluindo(t) },
              ]}
            />
          ))}
        </ul>
      </div>

      <ConfirmDialog
        open={!!excluindo}
        onClose={() => { if (!processando) setExcluindo(null) }}
        onConfirm={confirmarExclusao}
        loading={processando}
        confirmLabel="Excluir"
        title="Excluir modelo"
        message={<p>Excluir o modelo <strong>{excluindo?.nome}</strong>? Essa ação não pode ser desfeita.</p>}
      />
    </>
  )
}
