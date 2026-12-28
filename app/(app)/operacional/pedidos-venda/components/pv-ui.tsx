'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { toast } from '@/lib/toast'
import { reativarSaleOrderAction, updateSaleOrderStatusAction } from '../actions'
import type { SaleOrder } from '../queries'

// Peças comuns à lista, à página e ao formulário do pedido de venda

export const STATUS_SELO: Record<SaleOrder['status'], { texto: string; fundo: string; cor: string }> = {
  orcamento: { texto: 'Orçamento', fundo: '#F3F4F6', cor: '#6B7280' },
  confirmado: { texto: 'Confirmado', fundo: '#DBEAFE', cor: '#1D4ED8' },
  em_producao: { texto: 'Em produção', fundo: '#FEF3C7', cor: '#B45309' },
  enviado: { texto: 'Enviado', fundo: '#F3E8FF', cor: '#7E22CE' },
  entregue: { texto: 'Entregue', fundo: '#DCFCE7', cor: '#15803D' },
  recusado: { texto: 'Recusado', fundo: '#FEE2E2', cor: '#B91C1C' },
  cancelado: { texto: 'Cancelado', fundo: '#FEE2E2', cor: '#B91C1C' },
}

export function Selo({ texto, fundo, cor }: { texto: string; fundo: string; cor: string }) {
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap" style={{ backgroundColor: fundo, color: cor }}>{texto}</span>
}
export function SeloPedido({ status }: { status: SaleOrder['status'] }) {
  return <Selo {...STATUS_SELO[status]} />
}

export const FORMA_LABELS: Record<string, string> = {
  dinheiro: 'Dinheiro', pix: 'Pix', credito: 'Cartão de crédito', debito: 'Cartão de débito', boleto: 'Boleto', outro: 'Outro',
}

export const numPedido = (n: number) => `#${String(n).padStart(3, '0')}`
export const brl = (v: number) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const dataBr = (d: string | null) => (d ? d.slice(0, 10).split('-').reverse().join('/') : '—')
export const nItens = (n: number) => `${n} ${n === 1 ? 'item' : 'itens'}`

/** Próxima etapa do fluxo do sistema e o nome do botão que avança */
export const PROXIMA: Partial<Record<SaleOrder['status'], { status: SaleOrder['status']; rotulo: string }>> = {
  orcamento: { status: 'confirmado', rotulo: 'Cliente aprovou: virar venda' },
  confirmado: { status: 'em_producao', rotulo: 'Em produção' },
  em_producao: { status: 'enviado', rotulo: 'Enviar' },
  enviado: { status: 'entregue', rotulo: 'Marcar entregue' },
}

export const daOS = (o: SaleOrder) => !!o.service_order_id
export const inativo = (o: SaleOrder) => o.status === 'cancelado' || o.status === 'recusado'
export const podeCancelar = (o: SaleOrder) => !daOS(o) && !inativo(o) && o.status !== 'entregue'
export const podeReativar = (o: SaleOrder) => !daOS(o) && inativo(o)
/** Faltam vendedor ou forma de pagamento (aviso do protótipo) */
export const faltando = (o: SaleOrder) => (inativo(o) ? [] : [!o.vendedor_id && 'vendedor', !o.forma_pagamento && 'forma de pagamento'].filter(Boolean) as string[])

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
          O pedido {numero !== undefined && <strong>{numPedido(numero)}</strong>} fica cancelado e continua guardado na lista. Dá para reativar depois: ele volta como orçamento.
        </p>
      </div>
      <div className="flex justify-end gap-2 pt-6">
        <Button type="button" variant="secondary" onClick={onClose} disabled={loading}>Voltar</Button>
        <Button type="button" variant="danger" onClick={onConfirm} loading={loading}>Confirmar cancelamento</Button>
      </div>
    </Modal>
  )
}

/** Avançar etapa, Cliente recusou, Cancelar (com confirmação) e Reativar */
export function useAcoesPedido() {
  const router = useRouter()
  const [cancelar, setCancelar] = useState<SaleOrder | null>(null)
  const [processando, setProcessando] = useState<string | null>(null)

  async function mudar(o: SaleOrder, status: SaleOrder['status']) {
    setProcessando(o.id)
    const r = await updateSaleOrderStatusAction(o.id, status)
    setProcessando(null)
    setCancelar(null)
    if ('error' in r && r.error) { toast.error(r.error); return }
    const n = numPedido(o.numero)
    toast(
      status === 'entregue' ? `Pedido ${n} entregue. Estoque baixado e recebimento lançado.`
        : status === 'cancelado' ? `Pedido ${n} cancelado.`
        : status === 'recusado' ? `Orçamento ${n} marcado como recusado.`
        : `Pedido ${n}: ${STATUS_SELO[status].texto.toLowerCase()}.`,
    )
    router.refresh()
  }

  async function reativar(o: SaleOrder) {
    setProcessando(o.id)
    const r = await reativarSaleOrderAction(o.id)
    setProcessando(null)
    if ('error' in r && r.error) { toast.error(r.error); return }
    toast(`Pedido ${numPedido(o.numero)} reativado como orçamento.`)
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

  return {
    avancar: (o: SaleOrder) => { const p = PROXIMA[o.status]; if (p) mudar(o, p.status) },
    recusar: (o: SaleOrder) => mudar(o, 'recusado'),
    pedirCancelamento: setCancelar,
    reativar,
    processando,
    dialogo,
  }
}
