'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { toast } from '@/lib/toast'
import { toggleProductAtivoAction } from '../actions'
import type { Product } from '../queries'

// Peças comuns à lista e à página do produto

export function brl(v: number | null | undefined) {
  return v === null || v === undefined ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function SeloInativo() {
  return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap" style={{ backgroundColor: '#F3F4F6', color: '#6B7280' }}>Inativo</span>
}

/** Pop-up do protótipo para cancelar (inativar) o cadastro: nada é apagado e dá para reativar depois */
function CancelarCadastroDialog({ nome, open, loading, onClose, onConfirm }: {
  nome?: string; open: boolean; loading?: boolean; onClose: () => void; onConfirm: () => void
}) {
  return (
    <Modal open={open} onClose={onClose} title="Cancelar este cadastro?">
      <div className="flex items-start gap-4">
        <span className="shrink-0 w-11 h-11 rounded-full flex items-center justify-center bg-red-50" style={{ color: 'var(--color-error)' }}>
          <Icon name="eye-off" size={20} />
        </span>
        <p className="text-sm pt-1" style={{ color: 'var(--color-text-secondary)' }}>
          {nome ? <strong>{nome}</strong> : 'O item'} ficará inativo e não aparecerá em pedidos novos. Nada é apagado e dá para reativar depois.
        </p>
      </div>
      <div className="flex justify-end gap-2 pt-6">
        <Button type="button" variant="secondary" onClick={onClose} disabled={loading}>Voltar</Button>
        <Button type="button" variant="danger" onClick={onConfirm} loading={loading}>Confirmar cancelamento</Button>
      </div>
    </Modal>
  )
}

/** Cancelar (com confirmação) e Reativar (direto), usando a ação de ativo/inativo que já existia */
export function useSituacaoProduto() {
  const router = useRouter()
  const [cancelar, setCancelar] = useState<Product | null>(null)
  const [processando, setProcessando] = useState<string | null>(null)

  async function mudar(p: Product, ativo: boolean) {
    setProcessando(p.id)
    const r = await toast.promise(toggleProductAtivoAction(p.id, ativo), {
      loading: ativo ? 'Reativando…' : 'Cancelando…',
      success: ativo ? `${p.nome} reativado.` : `${p.nome} cancelado. Ele ficou inativo.`,
      error: 'Não foi possível atualizar o item.',
    })
    setProcessando(null)
    setCancelar(null)
    if (!('error' in r)) router.refresh()
  }

  const dialogo = (
    <CancelarCadastroDialog
      open={!!cancelar}
      nome={cancelar?.nome}
      loading={!!cancelar && processando === cancelar.id}
      onClose={() => { if (!processando) setCancelar(null) }}
      onConfirm={() => { if (cancelar) mudar(cancelar, false) }}
    />
  )

  return { pedirCancelamento: setCancelar, reativar: (p: Product) => mudar(p, true), processando, dialogo }
}
