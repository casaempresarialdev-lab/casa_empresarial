'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { toast } from '@/lib/toast'
import { createAjusteEstoqueAction } from '../actions'
import type { ProdutoComEstoque } from '../queries'

// Novo acerto em página própria (protótipo: "← Voltar para Estoque", título "Novo acerto",
// cartão com os campos e Registrar acerto / Cancelar). Substitui o antigo modal, com os mesmos campos.

const labelSty = { color: 'var(--color-text-secondary)' }
const fieldCls = 'h-10 w-full rounded-lg border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]'
const fieldSty = { borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', backgroundColor: '#fff' }
const voltar = '/operacional/estoque'

export function AcertoPage({ companyId, produtos }: { companyId: string; produtos: ProdutoComEstoque[] }) {
  const router = useRouter()
  const [productId, setProductId] = useState('')
  const [tipo, setTipo] = useState<'entrada' | 'saida'>('entrada')
  const [quantidade, setQuantidade] = useState('1')
  const [motivo, setMotivo] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  const sel = produtos.find((p) => p.id === productId)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    setSalvando(true)
    const fd = new FormData()
    fd.set('product_id', productId)
    fd.set('tipo', tipo)
    fd.set('quantidade', quantidade)
    fd.set('motivo', motivo)
    const r = await createAjusteEstoqueAction(companyId, fd)
    setSalvando(false)
    if ('error' in r && r.error) { setErro(r.error); return }
    toast('Acerto registrado. Ele aparece na aba Movimentações.')
    router.push(voltar)
    router.refresh()
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Estoque</h1>
        <Breadcrumb current="Novo acerto" />
      </div>

      <div>
        <button type="button" onClick={() => router.push(voltar)} className="inline-flex items-center gap-1 text-sm mb-2 hover:underline" style={{ color: 'var(--color-text-secondary)' }}>
          <Icon name="chevron-left" size={14} /> Voltar para <b>Estoque</b>
        </button>
        <h2 className="text-2xl font-extrabold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>Novo acerto</h2>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <section className="app-card p-6 flex flex-col gap-4">
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Entradas e saídas sem pedido. Fica registrado na aba Movimentações.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1">
              <label htmlFor="acerto-item" className="text-sm font-medium" style={labelSty}>Item *</label>
              <select id="acerto-item" value={productId} onChange={(e) => setProductId(e.target.value)} className={fieldCls} style={fieldSty} required>
                <option value="">Selecione</option>
                {produtos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
              </select>
              <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                {sel ? `Saldo atual: ${sel.estoque_atual} ${sel.unidade_medida}` : 'Só aparecem produtos ativos com controle de estoque.'}
              </p>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="acerto-tipo" className="text-sm font-medium" style={labelSty}>Tipo *</label>
              <select id="acerto-tipo" value={tipo} onChange={(e) => setTipo(e.target.value as 'entrada' | 'saida')} className={fieldCls} style={fieldSty}>
                <option value="entrada">Entrada manual</option>
                <option value="saida">Saída manual</option>
              </select>
            </div>
            <Input id="acerto-qtd" label="Quantidade *" type="number" min="1" value={quantidade} onChange={(e) => setQuantidade(e.target.value)} required />
            <Input id="acerto-motivo" label="Observação *" hint="Exemplo: quebra, perda, doação, divergência de contagem." value={motivo} onChange={(e) => setMotivo(e.target.value)} required />
          </div>
          {erro && <p className="text-sm p-3 rounded-lg bg-red-50" role="alert" style={{ color: 'var(--color-error)' }}>{erro}</p>}
        </section>

        <div className="flex justify-end gap-2 pb-4">
          <Button type="button" variant="secondary" onClick={() => router.push(voltar)} disabled={salvando}>Cancelar</Button>
          <Button type="submit" loading={salvando}>Registrar acerto</Button>
        </div>
      </form>
    </div>
  )
}
