'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { createAjusteEstoqueAction } from '../actions'
import type { ProdutoComEstoque } from '../queries'

interface Props {
  open: boolean
  onClose: () => void
  companyId: string
  produtos: ProdutoComEstoque[]
}

const labelStyle = { color: 'var(--color-text-secondary)', fontSize: '0.75rem', fontWeight: 500, marginBottom: 4, display: 'block' }

export function ModalAjuste({ open, onClose, companyId, produtos }: Props) {
  const router = useRouter()
  const [productId, setProductId] = useState('')
  const [tipo, setTipo] = useState<'entrada' | 'saida'>('entrada')
  const [quantidade, setQuantidade] = useState('')
  const [motivo, setMotivo] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setProductId(''); setTipo('entrada'); setQuantidade(''); setMotivo(''); setError('')
  }, [open])

  const produtoSelecionado = produtos.find((p) => p.id === productId)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const fd = new FormData()
    fd.set('product_id', productId)
    fd.set('tipo', tipo)
    fd.set('quantidade', quantidade)
    fd.set('motivo', motivo)

    const result = await createAjusteEstoqueAction(companyId, fd)

    setLoading(false)
    if ('error' in result) { setError(result.error ?? 'Erro ao salvar.'); return }
    router.refresh()
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title="Novo acerto de estoque" className="sm:max-w-md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label style={labelStyle}>Produto *</label>
          <select
            value={productId} onChange={(e) => setProductId(e.target.value)} required
            className="w-full px-3 py-2 rounded-lg border text-sm"
            style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
          >
            <option value="">Selecione...</option>
            {produtos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
          {produtoSelecionado && (
            <p className="text-xs mt-1" style={{ color: 'var(--color-text-muted)' }}>
              Estoque atual: {produtoSelecionado.estoque_atual} {produtoSelecionado.unidade_medida}
            </p>
          )}
        </div>

        <div>
          <label style={labelStyle}>Tipo</label>
          <div className="flex gap-2">
            {(['entrada', 'saida'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTipo(t)}
                className="flex-1 py-2 rounded-lg text-sm font-medium border transition-colors"
                style={{
                  backgroundColor: tipo === t ? 'var(--color-primary)' : 'white',
                  borderColor: tipo === t ? 'var(--color-primary-dark)' : 'var(--color-bg-surface)',
                  color: tipo === t ? 'var(--color-primary-darker)' : 'var(--color-text-secondary)',
                }}
              >
                {t === 'entrada' ? 'Entrada' : 'Saída'}
              </button>
            ))}
          </div>
        </div>

        <Input label="Quantidade *" type="number" min="1" value={quantidade} onChange={(e) => setQuantidade(e.target.value)} required />

        <div>
          <label style={labelStyle}>Motivo *</label>
          <textarea
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            rows={2}
            placeholder="Ex.: quebra, perda, doação, divergência de contagem..."
            className="w-full px-3 py-2 rounded-lg border text-sm resize-none"
            style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
            required
          />
        </div>

        {error && <p className="text-sm p-3 rounded-lg bg-red-50" style={{ color: 'var(--color-error)' }}>{error}</p>}

        <div className="flex gap-3 justify-end pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" loading={loading}>Registrar acerto</Button>
        </div>
      </form>
    </Modal>
  )
}
