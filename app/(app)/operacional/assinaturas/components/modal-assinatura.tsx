'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { createSubscriptionAction, updateSubscriptionAction } from '../actions'
import type { Subscription, SubscriptionItem } from '../queries'

interface Props {
  open: boolean
  onClose: () => void
  companyId: string
  assinatura: Subscription | null
  itemIdPadrao?: string
  clientes: { id: string; nome: string }[]
  items: SubscriptionItem[]
}

const labelStyle = { color: 'var(--color-text-secondary)', fontSize: '0.75rem', fontWeight: 500, marginBottom: 4, display: 'block' }

export function ModalAssinatura({ open, onClose, companyId, assinatura, itemIdPadrao, clientes, items }: Props) {
  const router = useRouter()
  const [contactId, setContactId] = useState('')
  const [itemId, setItemId] = useState('')
  const [identificador, setIdentificador] = useState('')
  const [valorMensal, setValorMensal] = useState('')
  const [diaVencimento, setDiaVencimento] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const itensAtivos = items.filter((i) => i.ativo || i.id === assinatura?.subscription_item_id)

  useEffect(() => {
    if (!open) return
    setContactId(assinatura?.contact_id ?? '')
    const itemInicial = assinatura?.subscription_item_id ?? itemIdPadrao ?? ''
    setItemId(itemInicial)
    setIdentificador(assinatura?.identificador ?? '')
    if (assinatura) {
      setValorMensal(String(assinatura.valor_mensal))
      setDiaVencimento(String(assinatura.dia_vencimento))
    } else {
      const i = items.find((i) => i.id === itemInicial)
      setValorMensal(i ? String(i.valor_mensal) : '')
      setDiaVencimento(i ? String(i.dia_vencimento) : '')
    }
    setError('')
  }, [open, assinatura, itemIdPadrao, items])

  function selecionarItem(id: string) {
    setItemId(id)
    if (assinatura) return
    const i = items.find((i) => i.id === id)
    if (i) { setValorMensal(String(i.valor_mensal)); setDiaVencimento(String(i.dia_vencimento)) }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const fd = new FormData()
    fd.set('contact_id', contactId)
    fd.set('subscription_item_id', itemId)
    fd.set('identificador', identificador)
    fd.set('valor_mensal', valorMensal)
    fd.set('dia_vencimento', diaVencimento)

    const result = assinatura
      ? await updateSubscriptionAction(companyId, assinatura.id, fd)
      : await createSubscriptionAction(companyId, fd)

    setLoading(false)
    if ('error' in result) { setError(result.error ?? 'Erro ao salvar.'); return }
    router.refresh()
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title={assinatura ? 'Editar assinatura' : 'Nova assinatura'} className="sm:max-w-md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label style={labelStyle}>Cliente *</label>
          <select
            value={contactId} onChange={(e) => setContactId(e.target.value)} required
            className="w-full px-3 py-2 rounded-lg border text-sm"
            style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
          >
            <option value="">Selecione...</option>
            {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </div>

        <div>
          <label style={labelStyle}>Item de assinatura *</label>
          <select
            value={itemId} onChange={(e) => selecionarItem(e.target.value)} required
            className="w-full px-3 py-2 rounded-lg border text-sm"
            style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
          >
            <option value="">Selecione...</option>
            {itensAtivos.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}
          </select>
        </div>

        <Input label="Identificador" value={identificador} onChange={(e) => setIdentificador(e.target.value)} placeholder="Ex.: vaga 12, armário B3, contrato 2026-004" />

        <div className="grid grid-cols-2 gap-3">
          <Input label="Valor mensal (R$) *" type="number" min="0" step="0.01" value={valorMensal} onChange={(e) => setValorMensal(e.target.value)} required />
          <Input label="Dia de vencimento (1-28) *" type="number" min="1" max="28" value={diaVencimento} onChange={(e) => setDiaVencimento(e.target.value)} required />
        </div>

        {error && <p className="text-sm p-3 rounded-lg bg-red-50" style={{ color: 'var(--color-error)' }}>{error}</p>}

        <div className="flex gap-3 justify-end pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" loading={loading}>{assinatura ? 'Salvar' : 'Criar'}</Button>
        </div>
      </form>
    </Modal>
  )
}
