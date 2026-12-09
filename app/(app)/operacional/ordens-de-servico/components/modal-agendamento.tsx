'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { agendarServicoAction } from '../actions'
import type { ServiceOrder } from '../queries'

interface Props {
  open: boolean
  onClose: () => void
  companyId: string
  order: ServiceOrder | null
}

const labelStyle = { color: 'var(--color-text-secondary)', fontSize: '0.75rem', fontWeight: 500, marginBottom: 4, display: 'block' }

// Horários de 07:00 às 19:00, de 30 em 30 minutos
const HORARIOS = Array.from({ length: 25 }, (_, i) => {
  const minutos = 7 * 60 + i * 30
  const h = String(Math.floor(minutos / 60)).padStart(2, '0')
  const m = String(minutos % 60).padStart(2, '0')
  return `${h}:${m}`
})

function hojeISO() {
  return new Date().toISOString().slice(0, 10)
}

export function ModalAgendamento({ open, onClose, companyId, order }: Props) {
  const router = useRouter()
  const [dia, setDia] = useState('')
  const [horario, setHorario] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    if (order?.agendamento_em) {
      const d = new Date(order.agendamento_em)
      setDia(d.toISOString().slice(0, 10))
      setHorario(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`)
    } else {
      setDia(''); setHorario('')
    }
    setError('')
  }, [open, order])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!order) return
    if (!dia || !horario) { setError('Escolha o dia e o horário.'); return }
    setLoading(true)
    setError('')

    const [h, m] = horario.split(':')
    const dataHora = new Date(`${dia}T${h}:${m}:00`)

    const r = await agendarServicoAction(order.id, companyId, dataHora.toISOString())
    setLoading(false)
    if ('error' in r) { setError(r.error ?? 'Erro ao agendar.'); return }
    router.refresh()
    onClose()
  }

  if (!order) return null

  return (
    <Modal open={open} onClose={onClose} title={`Agendar serviço — OS #${String(order.numero).padStart(3, '0')}`} className="sm:max-w-sm">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label style={labelStyle}>Dia</label>
          <input type="date" min={hojeISO()} value={dia} onChange={(e) => setDia(e.target.value)} className="w-full px-3 py-2 rounded-lg border text-sm" style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }} />
        </div>
        <div>
          <label style={labelStyle}>Horário</label>
          <select value={horario} onChange={(e) => setHorario(e.target.value)} className="w-full px-3 py-2 rounded-lg border text-sm" style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}>
            <option value="">Selecione...</option>
            {HORARIOS.map((h) => <option key={h} value={h}>{h}</option>)}
          </select>
        </div>

        {error && <p className="text-sm p-3 rounded-lg bg-red-50" style={{ color: 'var(--color-error)' }}>{error}</p>}

        <div className="flex gap-3 justify-end pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" loading={loading}>Confirmar agendamento</Button>
        </div>
      </form>
    </Modal>
  )
}
