'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { salvarRegraComissaoAction } from '../actions'
import { BASE_LABEL, BASES_REGRA_FUNCIONARIO, BASES_REGRA_PADRAO, type CommissionRule } from '../types'

interface Props {
  open: boolean
  onClose: () => void
  companyId: string
  /** null = regra padrão da empresa */
  employeeId: string | null
  employeeNome?: string
  regraAtual: CommissionRule | null
}

export function ModalRegra({ open, onClose, companyId, employeeId, employeeNome, regraAtual }: Props) {
  const router = useRouter()
  const isPadrao = employeeId === null
  const basesPermitidas = isPadrao ? BASES_REGRA_PADRAO : BASES_REGRA_FUNCIONARIO

  const [tipo, setTipo] = useState<'percentual' | 'valor_fixo_dia'>('percentual')
  const [base, setBase] = useState<string>(basesPermitidas[0])
  const [percentual, setPercentual] = useState('')
  const [valorFixo, setValorFixo] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setTipo(regraAtual?.tipo ?? 'percentual')
      setBase(regraAtual?.base ?? basesPermitidas[0])
      setPercentual(regraAtual?.percentual ? String(regraAtual.percentual) : '')
      setValorFixo(regraAtual?.valor_fixo ? String(regraAtual.valor_fixo) : '')
      setError('')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, regraAtual])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const fd = new FormData()
    fd.set('tipo', tipo)
    fd.set('base', base)
    fd.set('percentual', percentual)
    fd.set('valor_fixo', valorFixo)

    const result = await salvarRegraComissaoAction(companyId, employeeId, fd)
    setLoading(false)
    if ('error' in result) { setError(result.error ?? 'Erro'); return }
    router.refresh()
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isPadrao ? 'Regra padrão da empresa' : `Regra de comissão — ${employeeNome ?? ''}`}
      description={isPadrao ? 'Vale para quem não tem uma regra própria.' : undefined}
      className="sm:max-w-md"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTipo('percentual')}
            className="flex-1 py-2 rounded-lg text-sm font-medium border transition-colors"
            style={{
              backgroundColor: tipo === 'percentual' ? 'var(--color-primary)' : 'white',
              borderColor: tipo === 'percentual' ? 'var(--color-primary-dark)' : 'var(--color-bg-surface)',
              color: tipo === 'percentual' ? 'var(--color-primary-darker)' : 'var(--color-text-secondary)',
            }}
          >
            % sobre uma base
          </button>
          {!isPadrao && (
            <button
              type="button"
              onClick={() => setTipo('valor_fixo_dia')}
              className="flex-1 py-2 rounded-lg text-sm font-medium border transition-colors"
              style={{
                backgroundColor: tipo === 'valor_fixo_dia' ? 'var(--color-primary)' : 'white',
                borderColor: tipo === 'valor_fixo_dia' ? 'var(--color-primary-dark)' : 'var(--color-bg-surface)',
                color: tipo === 'valor_fixo_dia' ? 'var(--color-primary-darker)' : 'var(--color-text-secondary)',
              }}
            >
              R$ fixo por dia trabalhado
            </button>
          )}
        </div>

        {tipo === 'percentual' ? (
          <>
            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>Base de cálculo</label>
              <select value={base} onChange={(e) => setBase(e.target.value)}
                className="h-10 w-full rounded-lg border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]"
                style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', backgroundColor: 'white' }}>
                {basesPermitidas.map((b) => <option key={b} value={b}>{BASE_LABEL[b]}</option>)}
              </select>
            </div>
            <Input label="Percentual (%) *" value={percentual} onChange={(e) => setPercentual(e.target.value)} placeholder="0,00" inputMode="decimal" required />
          </>
        ) : (
          <Input label="Valor por dia trabalhado (R$) *" value={valorFixo} onChange={(e) => setValorFixo(e.target.value)} placeholder="0,00" inputMode="decimal" required />
        )}

        {error && <p className="text-sm p-3 rounded-lg bg-red-50" style={{ color: 'var(--color-error)' }}>{error}</p>}

        <div className="flex gap-3 pt-1">
          <Button type="button" variant="ghost" className="flex-1" onClick={onClose}>Cancelar</Button>
          <Button type="submit" loading={loading} className="flex-1">Salvar</Button>
        </div>
      </form>
    </Modal>
  )
}
