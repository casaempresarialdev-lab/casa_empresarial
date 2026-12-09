'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { createSubscriptionItemAction, updateSubscriptionItemAction } from '../actions'
import type { SubscriptionItem } from '../queries'

interface Props {
  open: boolean
  onClose: () => void
  companyId: string
  item: SubscriptionItem | null
  produtosServicos: { id: string; nome: string; tipo: 'produto' | 'servico'; preco_venda: number | null }[]
}

const labelStyle = { color: 'var(--color-text-secondary)', fontSize: '0.75rem', fontWeight: 500, marginBottom: 4, display: 'block' }

export function ModalItem({ open, onClose, companyId, item, produtosServicos }: Props) {
  const router = useRouter()
  const [origem, setOrigem] = useState<'novo' | 'vinculado'>('novo')
  const [produtoId, setProdutoId] = useState('')
  const [nome, setNome] = useState('')
  const [descricao, setDescricao] = useState('')
  const [categoria, setCategoria] = useState('')
  const [valorMensal, setValorMensal] = useState('')
  const [diaVencimento, setDiaVencimento] = useState('')
  const [unidadeLabel, setUnidadeLabel] = useState('')
  const [quantidadeUnidades, setQuantidadeUnidades] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setOrigem(item?.origem ?? 'novo')
    setProdutoId(item?.produto_id ?? '')
    setNome(item?.nome ?? '')
    setDescricao(item?.descricao ?? '')
    setCategoria(item?.categoria ?? '')
    setValorMensal(item ? String(item.valor_mensal) : '')
    setDiaVencimento(item ? String(item.dia_vencimento) : '')
    setUnidadeLabel(item?.unidade_label ?? 'unidade')
    setQuantidadeUnidades(item?.quantidade_unidades != null ? String(item.quantidade_unidades) : '')
    setError('')
  }, [open, item])

  function selecionarProduto(id: string) {
    setProdutoId(id)
    const p = produtosServicos.find((p) => p.id === id)
    if (p) {
      setNome(p.nome)
      if (p.preco_venda != null) setValorMensal(String(p.preco_venda))
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const fd = new FormData()
    fd.set('origem', origem)
    if (origem === 'vinculado') fd.set('produto_id', produtoId)
    fd.set('nome', nome)
    fd.set('descricao', descricao)
    fd.set('categoria', categoria)
    fd.set('valor_mensal', valorMensal)
    fd.set('dia_vencimento', diaVencimento)
    fd.set('unidade_label', unidadeLabel)
    fd.set('quantidade_unidades', quantidadeUnidades)

    const result = item
      ? await updateSubscriptionItemAction(companyId, item.id, fd)
      : await createSubscriptionItemAction(companyId, fd)

    setLoading(false)
    if ('error' in result) { setError(result.error ?? 'Erro ao salvar.'); return }
    router.refresh()
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title={item ? 'Editar item de assinatura' : 'Novo item de assinatura'} className="sm:max-w-lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label style={labelStyle}>Origem</label>
          <div className="flex gap-2">
            {(['novo', 'vinculado'] as const).map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => setOrigem(o)}
                className="flex-1 py-2 rounded-lg text-sm font-medium border transition-colors"
                style={{
                  backgroundColor: origem === o ? 'var(--color-primary)' : 'white',
                  borderColor: origem === o ? 'var(--color-primary-dark)' : 'var(--color-bg-surface)',
                  color: origem === o ? 'var(--color-primary-darker)' : 'var(--color-text-secondary)',
                }}
              >
                {o === 'novo' ? 'Novo' : 'Vinculado a produto/serviço'}
              </button>
            ))}
          </div>
        </div>

        {origem === 'vinculado' && (
          <div>
            <label style={labelStyle}>Produto ou serviço *</label>
            <select
              value={produtoId} onChange={(e) => selecionarProduto(e.target.value)} required
              className="w-full px-3 py-2 rounded-lg border text-sm"
              style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
            >
              <option value="">Selecione...</option>
              {produtosServicos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          </div>
        )}

        <Input label="Nome *" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Vaga de estacionamento, Mensalidade de aula" required />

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

        <Input label="Categoria" value={categoria} onChange={(e) => setCategoria(e.target.value)} />

        <div className="grid grid-cols-2 gap-3">
          <Input label="Valor mensal (R$) *" type="number" min="0" step="0.01" value={valorMensal} onChange={(e) => setValorMensal(e.target.value)} required />
          <Input label="Dia de vencimento (1-28) *" type="number" min="1" max="28" value={diaVencimento} onChange={(e) => setDiaVencimento(e.target.value)} required />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Input label="Como cada unidade é chamada" value={unidadeLabel} onChange={(e) => setUnidadeLabel(e.target.value)} placeholder="Ex.: vaga, armário, matrícula" />
          <Input label="Quantidade de unidades" type="number" min="1" value={quantidadeUnidades} onChange={(e) => setQuantidadeUnidades(e.target.value)} placeholder="Deixe em branco se ilimitado" />
        </div>

        {error && <p className="text-sm p-3 rounded-lg bg-red-50" style={{ color: 'var(--color-error)' }}>{error}</p>}

        <div className="flex gap-3 justify-end pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" loading={loading}>{item ? 'Salvar' : 'Criar'}</Button>
        </div>
      </form>
    </Modal>
  )
}
