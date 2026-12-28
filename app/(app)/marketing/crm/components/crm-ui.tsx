'use client'

import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { ETAPA_LABEL, corEtapa, type EtapaLead } from '@/lib/crm/types'

/** Selo da etapa do lead, nas cores do protótipo */
export function SeloEtapa({ etapa }: { etapa: EtapaLead }) {
  const c = corEtapa(etapa)
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap" style={{ backgroundColor: c.fundo, color: c.cor }}>
      {ETAPA_LABEL[etapa]}
    </span>
  )
}

/** "Data e hora" de uma reunião: 09/12/2026 às 15:00 */
export function dataHoraTexto(iso: string) {
  const d = new Date(iso)
  return `${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
}

/**
 * Pop-up único de cancelar o lead (protótipo: "Cancelar este lead?"). Não apaga nada: o lead vai para
 * a aba Leads não confirmados e pode ser reativado depois.
 */
export function CancelarLeadDialog({ nome, open, loading, onClose, onConfirm }: {
  nome?: string; open: boolean; loading?: boolean; onClose: () => void; onConfirm: () => void
}) {
  return (
    <Modal open={open} onClose={onClose} title="Cancelar este lead?">
      <div className="flex items-start gap-4">
        <span className="shrink-0 w-11 h-11 rounded-full flex items-center justify-center bg-red-50" style={{ color: 'var(--color-error)' }}>
          <Icon name="eye-off" size={20} />
        </span>
        <p className="text-sm pt-1" style={{ color: 'var(--color-text-secondary)' }}>
          {nome ? <><strong>{nome}</strong> vai para a aba Leads não confirmados</> : 'O lead vai para a aba Leads não confirmados'} e continua guardado. Dá para reativar depois.
        </p>
      </div>
      <div className="flex justify-end gap-2 pt-6">
        <Button type="button" variant="secondary" onClick={onClose} disabled={loading}>Voltar</Button>
        <Button type="button" variant="danger" onClick={onConfirm} loading={loading}>Confirmar cancelamento</Button>
      </div>
    </Modal>
  )
}
