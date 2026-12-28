'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { toast } from '@/lib/toast'
import { reativarPurchaseOrderAction, updatePurchaseOrderStatusAction } from '../actions'
import type { PurchaseOrder } from '../queries'

// Peças comuns à lista, à página e ao formulário do pedido de compra

export const STATUS_SELO: Record<PurchaseOrder['status'], { texto: string; fundo: string; cor: string }> = {
  aguardando_aprovacao: { texto: 'Aguardando aprovação', fundo: '#FEF3C7', cor: '#B45309' },
  aprovado: { texto: 'Aprovado', fundo: '#DBEAFE', cor: '#1D4ED8' },
  recusado: { texto: 'Recusado', fundo: '#FEE2E2', cor: '#B91C1C' },
  recebido: { texto: 'Recebido', fundo: '#DCFCE7', cor: '#15803D' },
  cancelado: { texto: 'Cancelado', fundo: '#F3F4F6', cor: '#6B7280' },
}

export function SeloPedido({ status }: { status: PurchaseOrder['status'] }) {
  const s = STATUS_SELO[status]
  return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap" style={{ backgroundColor: s.fundo, color: s.cor }}>{s.texto}</span>
}

export const numPedido = (n: number) => `#${String(n).padStart(3, '0')}`
export const brl = (v: number) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const dataBr = (d: string | null) => (d ? d.slice(0, 10).split('-').reverse().join('/') : '—')
export const nItens = (n: number) => `${n} ${n === 1 ? 'item' : 'itens'}`

/** Pode cancelar: ainda não foi recebido nem cancelado (a ação recusa pedido recebido) */
export const podeCancelar = (o: PurchaseOrder) => o.status !== 'recebido' && o.status !== 'cancelado'

function CancelarPedidoDialog({ numero, open, loading, onClose, onConfirm }: {
  numero?: number; open: boolean; loading?: boolean; onClose: () => void; onConfirm: () => void
}) {
  return (
    <Modal open={open} onClose={onClose} title="Cancelar este pedido?">
      <div className="flex items-start gap-4">
        <span className="shrink-0 w-11 h-11 rounded-full flex items-center justify-center bg-red-50" style={{ color: 'var(--color-error)' }}>
          <Icon name="eye-off" size={20} />
        </span>
        <p className="text-sm pt-1" style={{ color: 'var(--color-text-secondary)' }}>
          O pedido {numero !== undefined && <strong>{numPedido(numero)}</strong>} fica cancelado e sai da fila de aprovação em Pagamentos. Ele continua guardado na lista e dá para reativar depois.
        </p>
      </div>
      <div className="flex justify-end gap-2 pt-6">
        <Button type="button" variant="secondary" onClick={onClose} disabled={loading}>Voltar</Button>
        <Button type="button" variant="danger" onClick={onConfirm} loading={loading}>Confirmar cancelamento</Button>
      </div>
    </Modal>
  )
}

/** Cancelar (com confirmação), Reativar e Marcar recebido */
export function useAcoesPedido() {
  const router = useRouter()
  const [cancelar, setCancelar] = useState<PurchaseOrder | null>(null)
  const [processando, setProcessando] = useState<string | null>(null)

  async function mudar(o: PurchaseOrder, status: 'recebido' | 'cancelado') {
    setProcessando(o.id)
    const r = await updatePurchaseOrderStatusAction(o.id, status)
    setProcessando(null)
    setCancelar(null)
    if ('error' in r && r.error) { toast.error(r.error); return }
    toast(status === 'recebido' ? `Pedido ${numPedido(o.numero)} recebido. Estoque atualizado.` : `Pedido ${numPedido(o.numero)} cancelado.`)
    router.refresh()
  }

  async function reativar(o: PurchaseOrder) {
    setProcessando(o.id)
    const r = await reativarPurchaseOrderAction(o.id)
    setProcessando(null)
    if ('error' in r && r.error) { toast.error(r.error); return }
    toast(`Pedido ${numPedido(o.numero)} reativado. Ele volta para a aprovação do financeiro em Pagamentos.`)
    router.refresh()
  }

  const dialogo = (
    <CancelarPedidoDialog
      open={!!cancelar}
      numero={cancelar?.numero}
      loading={!!cancelar && processando === cancelar.id}
      onClose={() => { if (!processando) setCancelar(null) }}
      onConfirm={() => { if (cancelar) mudar(cancelar, 'cancelado') }}
    />
  )

  return { pedirCancelamento: setCancelar, marcarRecebido: (o: PurchaseOrder) => mudar(o, 'recebido'), reativar, processando, dialogo }
}
