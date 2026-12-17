'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { registrarMovimentoCaixaAction } from '../actions'

interface Props {
  open: boolean
  onClose: () => void
  companyId: string
  tipo: 'sangria' | 'suprimento' | null
}

const TITULO = { sangria: 'Sangria (retirada)', suprimento: 'Suprimento (reforço)' } as const

export function ModalMovimentoCaixa({ open, onClose, companyId, tipo }: Props) {
  const router = useRouter()
  const [valor, setValor] = useState('')
  const [motivo, setMotivo] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) { setValor(''); setMotivo(''); setError('') }
  }, [open])

  async function handleConfirmar() {
    if (!tipo) return
    setLoading(true)
    setError('')
    const fd = new FormData()
    fd.set('valor', valor)
    fd.set('motivo', motivo)
    const result = await registrarMovimentoCaixaAction(companyId, tipo, fd)
    setLoading(false)
    if ('error' in result) { setError(result.error ?? 'Erro ao registrar.'); return }
    onClose()
    router.refresh()
  }

  if (!tipo) return null

  return (
    <Modal open={open} onClose={onClose} title={TITULO[tipo]}>
      <div className="space-y-4">
        <div>
          <label className="text-sm font-medium block mb-1" style={{ color: 'var(--color-text-secondary)' }}>Valor</label>
          <Input value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" inputMode="decimal" autoFocus />
        </div>
        <div>
          <label className="text-sm font-medium block mb-1" style={{ color: 'var(--color-text-secondary)' }}>Motivo</label>
          <Input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder={tipo === 'sangria' ? 'Ex.: Depósito no banco' : 'Ex.: Troco inicial complementar'} />
        </div>

        {error && (
          <p className="text-sm p-3 rounded-lg bg-red-50" style={{ color: 'var(--color-error)' }}>{error}</p>
        )}

        <div className="flex gap-3 justify-end pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleConfirmar} loading={loading} disabled={!valor.trim() || !motivo.trim()}>Confirmar</Button>
        </div>
      </div>
    </Modal>
  )
}
