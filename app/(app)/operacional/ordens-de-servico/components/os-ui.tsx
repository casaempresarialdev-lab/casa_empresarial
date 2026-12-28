'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { toast } from '@/lib/toast'
import { cancelarOrdemAction, reativarOrdemAction } from '../actions'
import type { ServiceOrder } from '../queries'

// Peças comuns ao quadro, à página e ao formulário da ordem de serviço

export const PRIORIDADE_OPCOES = [
  { value: 'baixa', label: 'Baixa' },
  { value: 'media', label: 'Média' },
  { value: 'alta', label: 'Alta' },
  { value: 'urgente', label: 'Urgente' },
]
export const AUTORIZACAO_OPCOES = [
  { value: 'nao_necessaria', label: 'Não necessária' },
  { value: 'aguardando', label: 'Aguardando autorização' },
  { value: 'autorizada', label: 'Autorizada' },
  { value: 'recusada', label: 'Recusada' },
]

export const PRIORIDADE_SELO: Record<ServiceOrder['prioridade'], { texto: string; fundo: string; cor: string }> = {
  baixa: { texto: 'Baixa', fundo: '#F1F1F1', cor: '#6B7280' },
  media: { texto: 'Média', fundo: '#DBEAFE', cor: '#1D4ED8' },
  alta: { texto: 'Alta', fundo: '#F5E6D6', cor: '#B8641F' },
  urgente: { texto: 'Urgente', fundo: '#FEE2E2', cor: '#B91C1C' },
}
export const AUTORIZACAO_SELO: Record<string, { texto: string; fundo: string; cor: string }> = {
  nao_necessaria: { texto: 'Não necessária', fundo: '#F1F1F1', cor: '#6B7280' },
  aguardando: { texto: 'Aguardando autorização', fundo: '#F5E6D6', cor: '#B8641F' },
  autorizada: { texto: 'Autorizada', fundo: '#DCFCE7', cor: '#15803D' },
  recusada: { texto: 'Recusada', fundo: '#FEE2E2', cor: '#B91C1C' },
}

export function Selo({ texto, fundo, cor }: { texto: string; fundo: string; cor: string }) {
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap" style={{ backgroundColor: fundo, color: cor }}>{texto}</span>
}

export const numOrdem = (n: number) => `#${String(n).padStart(3, '0')}`
export const brl = (v: number) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const dataBr = (d: string | null) => (d ? d.slice(0, 10).split('-').reverse().join('/') : null)
export const dataHora = (iso: string | null) => {
  if (!iso) return null
  const d = new Date(iso)
  return `${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
}

function CancelarOrdemDialog({ numero, open, loading, onClose, onConfirm }: {
  numero?: number; open: boolean; loading?: boolean; onClose: () => void; onConfirm: () => void
}) {
  return (
    <Modal open={open} onClose={onClose} title="Cancelar esta ordem?">
      <div className="flex items-start gap-4">
        <span className="shrink-0 w-11 h-11 rounded-full flex items-center justify-center bg-red-50" style={{ color: 'var(--color-error)' }}>
          <Icon name="eye-off" size={20} />
        </span>
        <p className="text-sm pt-1" style={{ color: 'var(--color-text-secondary)' }}>
          A ordem {numero !== undefined && <strong>{numOrdem(numero)}</strong>} fica cancelada e continua no quadro, sem andamento. O pedido de venda ligado a ela também fica cancelado. Dá para reativar depois.
        </p>
      </div>
      <div className="flex justify-end gap-2 pt-6">
        <Button type="button" variant="secondary" onClick={onClose} disabled={loading}>Voltar</Button>
        <Button type="button" variant="danger" onClick={onConfirm} loading={loading}>Confirmar cancelamento</Button>
      </div>
    </Modal>
  )
}

/** Cancelar (com confirmação) e Reativar, com as ações que já existiam */
export function useSituacaoOrdem(companyId: string) {
  const router = useRouter()
  const [cancelar, setCancelar] = useState<ServiceOrder | null>(null)
  const [processando, setProcessando] = useState<string | null>(null)

  async function aplicar(o: ServiceOrder, reativando: boolean) {
    setProcessando(o.id)
    const r = reativando ? await reativarOrdemAction(o.id, companyId) : await cancelarOrdemAction(o.id, companyId)
    setProcessando(null)
    setCancelar(null)
    if ('error' in r && r.error) { toast.error(r.error); return }
    toast(reativando ? `Ordem ${numOrdem(o.numero)} reativada.` : `Ordem ${numOrdem(o.numero)} cancelada.`)
    router.refresh()
  }

  const dialogo = (
    <CancelarOrdemDialog
      open={!!cancelar}
      numero={cancelar?.numero}
      loading={!!cancelar && processando === cancelar.id}
      onClose={() => { if (!processando) setCancelar(null) }}
      onConfirm={() => { if (cancelar) aplicar(cancelar, false) }}
    />
  )

  return { pedirCancelamento: setCancelar, reativar: (o: ServiceOrder) => aplicar(o, true), processando, dialogo }
}
