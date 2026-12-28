'use client'

import { useState } from 'react'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { toast } from '@/lib/toast'
import { corStatusPlano, limitar, type Plano, type StatusPlano } from '@/lib/marketing/planejamento'
import { excluirPlanoAction } from '../actions'

// Peças do Planejamento Estratégico: selo, barra de progresso da lista e confirmação de exclusão.

/** Selo: vermelho em Atrasado, verde em Concluído, cinza no resto (status, prioridade e objetivo) */
export function SeloPlano({ texto, status }: { texto: string; status?: StatusPlano }) {
  const c = status ? corStatusPlano(status) : { fundo: '#F3F4F6', cor: '#4B5563' }
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap" style={{ backgroundColor: c.fundo, color: c.cor }}>
      {texto}
    </span>
  )
}

export function BarraProgresso({ valor }: { valor: number | null }) {
  if (valor == null) return <>—</>
  return (
    <span className="inline-flex items-center gap-2">
      <span className="inline-block h-1.5 w-16 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--color-bg-surface)' }} aria-hidden="true">
        <span className="block h-full rounded-full" style={{ width: `${limitar(valor)}%`, backgroundColor: 'var(--color-brand)' }} />
      </span>
      {valor}%
    </span>
  )
}

export function ExcluirPlano({ plano, companyId, onClose, onExcluido }: { plano: Plano | null; companyId: string; onClose: () => void; onExcluido: () => void }) {
  const [excluindo, setExcluindo] = useState(false)
  async function confirmar() {
    if (!plano) return
    setExcluindo(true)
    const r = await excluirPlanoAction(companyId, plano.id)
    setExcluindo(false)
    if ('error' in r) { toast.error(r.error); return }
    toast('Excluído.')
    onExcluido()
  }
  return (
    <ConfirmDialog
      open={!!plano}
      onClose={() => { if (!excluindo) onClose() }}
      onConfirm={confirmar}
      title="Excluir este item?"
      message="Ele será apagado e não dá para desfazer."
      confirmLabel="Excluir"
      loading={excluindo}
    />
  )
}
