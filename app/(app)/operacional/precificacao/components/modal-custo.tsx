'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { createExternalCostAction, updateExternalCostAction } from '../actions'
import type { ExternalCost } from '../queries'

interface Props {
  open: boolean
  onClose: () => void
  companyId: string
  custo: ExternalCost | null
}

const labelStyle = { color: 'var(--color-text-secondary)', fontSize: '0.75rem', fontWeight: 500, marginBottom: 4, display: 'block' }

const UNIDADES = [
  { value: 'litro', label: 'Litro' },
  { value: 'quilo', label: 'Quilo' },
  { value: 'hora', label: 'Hora' },
  { value: 'mes', label: 'Mês' },
  { value: 'km', label: 'Km' },
  { value: 'botijao', label: 'Botijão' },
  { value: 'unidade', label: 'Unidade' },
]

export function ModalCusto({ open, onClose, companyId, custo }: Props) {
  const router = useRouter()
  const [nome, setNome] = useState('')
  const [descricao, setDescricao] = useState('')
  const [unidade, setUnidade] = useState('unidade')
  const [valor, setValor] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setNome(custo?.nome ?? '')
    setDescricao(custo?.descricao ?? '')
    setUnidade(custo?.unidade ?? 'unidade')
    setValor(custo ? String(custo.valor_unitario) : '')
    setError('')
  }, [open, custo])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const fd = new FormData()
    fd.set('nome', nome)
    fd.set('descricao', descricao)
    fd.set('unidade', unidade)
    fd.set('valor_unitario', valor)

    const result = custo
      ? await updateExternalCostAction(companyId, custo.id, fd)
      : await createExternalCostAction(companyId, fd)

    setLoading(false)
    if ('error' in result) { setError(result.error ?? 'Erro ao salvar.'); return }
    router.refresh()
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title={custo ? 'Editar custo externo' : 'Novo custo externo'} className="sm:max-w-md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input label="Nome *" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Gás de cozinha, Aluguel do espaço, Gasolina" required />

        <div>
          <label style={labelStyle}>Descrição</label>
          <textarea
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            rows={2}
            className="w-full px-3 py-2 rounded-lg border text-sm resize-none"
            style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label style={labelStyle}>Unidade *</label>
            <select
              value={unidade} onChange={(e) => setUnidade(e.target.value)} required
              className="w-full px-3 py-2 rounded-lg border text-sm"
              style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
            >
              {UNIDADES.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
            </select>
          </div>
          <Input label="Valor por unidade (R$) *" type="number" min="0" step="0.01" value={valor} onChange={(e) => setValor(e.target.value)} required />
        </div>

        {error && <p className="text-sm p-3 rounded-lg bg-red-50" style={{ color: 'var(--color-error)' }}>{error}</p>}

        <div className="flex gap-3 justify-end pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" loading={loading}>{custo ? 'Salvar' : 'Criar'}</Button>
        </div>
      </form>
    </Modal>
  )
}
