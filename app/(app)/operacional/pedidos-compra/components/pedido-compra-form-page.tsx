'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { TABLE_HEAD_STYLE, TABLE_WRAPPER_CLASS, TH_CLASS, ROW_CLASS, ROW_STYLE } from '@/components/ui/table-styles'
import { toast } from '@/lib/toast'
import { createPurchaseOrderAction, updatePurchaseOrderAction } from '../actions'
import type { PedidoItem, PurchaseOrder } from '../queries'
import { brl, numPedido } from './pc-ui'

// Pedido de compra em página inteira (protótipo: "← Voltar", seções Pedido de compra, Itens do pedido
// e Observações, Salvar e Cancelar no fim). Substitui o antigo modal, com os mesmos campos.

type Produto = { id: string; nome: string; preco_custo: number | null; preco_venda: number | null; unidade_medida: string }

const labelSty = { color: 'var(--color-text-secondary)' }
const fieldCls = 'h-10 w-full rounded-lg border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]'
const fieldSty = { borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', backgroundColor: '#fff' }
const areaCls = 'w-full rounded-lg border px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]'
const cellInput = 'h-9 rounded-lg border px-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]'

function Secao({ titulo, descricao, children }: { titulo: string; descricao: string; children: React.ReactNode }) {
  return (
    <section className="app-card p-6 flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{titulo}</h2>
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>{descricao}</p>
      </div>
      {children}
    </section>
  )
}

const num = (v: string) => parseFloat(v.replace(',', '.'))
const sub = (qtd: number, preco: number) => parseFloat((qtd * preco).toFixed(2))

interface Props {
  companyId: string
  order: PurchaseOrder | null
  contacts: { id: string; nome: string; tipo: string }[]
  products: Produto[]
}

export function PedidoCompraFormPage({ companyId, order, contacts, products }: Props) {
  const router = useRouter()
  const editando = !!order
  const voltarPara = editando ? `/operacional/pedidos-compra/${order!.id}` : '/operacional/pedidos-compra'

  const [fornecedorId, setFornecedorId] = useState(order?.fornecedor_id ?? '')
  const [data, setData] = useState(order?.data ?? new Date().toISOString().slice(0, 10))
  const [dataEntrega, setDataEntrega] = useState(order?.data_entrega ?? '')
  const [numeroNota, setNumeroNota] = useState(order?.numero_nota ?? '')
  const [observacao, setObservacao] = useState(order?.observacao ?? '')
  const [itens, setItens] = useState<PedidoItem[]>(order?.itens ?? [])

  const [itemProductId, setItemProductId] = useState('')
  const [itemNome, setItemNome] = useState('')
  const [itemQtd, setItemQtd] = useState('1')
  const [itemPreco, setItemPreco] = useState('')
  const [salvando, setSalvando] = useState(false)

  const total = itens.reduce((s, i) => s + i.subtotal, 0)

  function escolherProduto(id: string) {
    setItemProductId(id)
    const p = products.find((x) => x.id === id)
    setItemNome(p?.nome ?? '')
    setItemPreco(p?.preco_custo != null ? String(p.preco_custo) : '')
  }

  function adicionar() {
    if (!itemNome.trim()) { toast.error('Escolha um produto do cadastro ou digite o nome do item.'); return }
    const qtd = num(itemQtd) || 1
    const preco = num(itemPreco) || 0
    setItens((prev) => [...prev, { product_id: itemProductId || null, nome: itemNome.trim(), qtd, preco_unitario: preco, subtotal: sub(qtd, preco) }])
    setItemProductId(''); setItemNome(''); setItemQtd('1'); setItemPreco('')
  }

  const mudarQtd = (i: number, v: string) => setItens((prev) => prev.map((it, k) => (k === i ? { ...it, qtd: num(v) || 0, subtotal: sub(num(v) || 0, it.preco_unitario) } : it)))
  const mudarPreco = (i: number, v: string) => setItens((prev) => prev.map((it, k) => (k === i ? { ...it, preco_unitario: num(v) || 0, subtotal: sub(it.qtd, num(v) || 0) } : it)))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSalvando(true)
    const fd = new FormData()
    fd.set('fornecedor_id', fornecedorId)
    fd.set('data', data)
    fd.set('data_entrega', dataEntrega)
    fd.set('numero_nota', numeroNota)
    fd.set('observacao', observacao)
    fd.set('itens', JSON.stringify(itens))
    const r = editando ? await updatePurchaseOrderAction(order!.id, fd) : await createPurchaseOrderAction(companyId, fd)
    setSalvando(false)
    if ('error' in r && r.error) { toast.error(r.error); return }
    toast(editando ? 'Pedido atualizado.' : 'Pedido criado. Ele aguarda a aprovação do financeiro em Pagamentos.')
    const id = editando ? order!.id : ('id' in r ? r.id : null)
    router.push(id ? `/operacional/pedidos-compra/${id}` : '/operacional/pedidos-compra')
    router.refresh()
  }

  const titulo = editando ? `Editar pedido ${numPedido(order!.numero)}` : 'Novo pedido de compra'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Pedidos de Compra</h1>
        <Breadcrumb current={editando ? 'Editar' : undefined} segmentLabels={editando ? { [order!.id]: `Pedido ${numPedido(order!.numero)}` } : undefined} />
      </div>

      <div>
        <button type="button" onClick={() => router.push(voltarPara)} className="inline-flex items-center gap-1 text-sm mb-2 hover:underline" style={{ color: 'var(--color-text-secondary)' }}>
          <Icon name="chevron-left" size={14} /> Voltar para <b>{editando ? `Pedido ${numPedido(order!.numero)}` : 'Pedidos de Compra'}</b>
        </button>
        <h2 className="text-2xl font-extrabold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{titulo}</h2>
        <p className="text-sm max-w-[700px]" style={{ color: 'var(--color-text-muted)' }}>
          {editando ? 'Editando o pedido de compra.' : 'Todo pedido novo vai para a aprovação do financeiro em Pagamentos.'}
        </p>
      </div>

      {order?.status === 'recusado' && (
        <div className="rounded-xl p-3 text-sm" role="status" style={{ backgroundColor: '#FEE2E2', color: '#B91C1C' }}>
          Este pedido foi recusado{order.motivo_recusa ? `: ${order.motivo_recusa}` : '.'} Salvar envia de novo para a aprovação do financeiro.
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <Secao titulo="Pedido de compra" descricao="De quem se compra e quando.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1 sm:col-span-2">
              <label htmlFor="pc-fornecedor" className="text-sm font-medium" style={labelSty}>Fornecedor</label>
              <select id="pc-fornecedor" value={fornecedorId} onChange={(e) => setFornecedorId(e.target.value)} className={fieldCls} style={fieldSty}>
                <option value="">Sem fornecedor</option>
                {contacts.map((c) => <option key={c.id} value={c.id}>{c.nome} ({c.tipo})</option>)}
              </select>
              {contacts.length === 0 && <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Nenhum contato cadastrado. Cadastre em Operacional → Contatos.</p>}
            </div>
            <Input id="pc-data" label="Data do pedido" type="date" value={data} onChange={(e) => setData(e.target.value)} />
            <Input id="pc-entrega" label="Previsão de entrega" type="date" value={dataEntrega} onChange={(e) => setDataEntrega(e.target.value)} />
            <Input id="pc-nota" label="Número da nota fiscal" value={numeroNota} onChange={(e) => setNumeroNota(e.target.value)} placeholder="Ex.: 12345" />
          </div>
        </Secao>

        <Secao titulo="Itens do pedido" descricao="O que será comprado, com a quantidade e o preço de cada item. O preço sugerido é o custo cadastrado e pode ser ajustado.">
          {itens.length === 0 ? (
            <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm" style={{ borderColor: 'var(--color-card-border)', color: 'var(--color-text-muted)' }}>Nenhum item adicionado.</p>
          ) : (
            <div className={TABLE_WRAPPER_CLASS}>
              <table className="w-full text-sm">
                <thead style={TABLE_HEAD_STYLE}>
                  <tr>
                    <th className={TH_CLASS}>Item</th>
                    <th className={TH_CLASS}>Quantidade</th>
                    <th className={TH_CLASS}>Preço unitário (R$)</th>
                    <th className={`${TH_CLASS} text-right`}>Subtotal</th>
                    <th className={TH_CLASS}><span className="sr-only">Ações</span></th>
                  </tr>
                </thead>
                <tbody>
                  {itens.map((it, i) => (
                    <tr key={i} className={ROW_CLASS} style={ROW_STYLE}>
                      <td className="px-[14px] py-2 font-medium" style={{ color: 'var(--color-text-primary)' }}>{it.nome}</td>
                      <td className="px-[14px] py-2">
                        <input type="number" min="0.01" step="any" value={it.qtd} onChange={(e) => mudarQtd(i, e.target.value)} className={`${cellInput} w-24`} style={fieldSty} aria-label={`Quantidade de ${it.nome}`} />
                      </td>
                      <td className="px-[14px] py-2">
                        <input type="text" inputMode="decimal" value={it.preco_unitario} onChange={(e) => mudarPreco(i, e.target.value)} className={`${cellInput} w-28`} style={fieldSty} aria-label={`Preço unitário de ${it.nome}`} />
                      </td>
                      <td className="px-[14px] py-2 text-right font-semibold tabular-nums whitespace-nowrap">{brl(it.subtotal)}</td>
                      <td className="px-2 py-2 text-right">
                        <Button type="button" variant="ghost" onClick={() => setItens((prev) => prev.filter((_, k) => k !== i))} aria-label={`Remover ${it.nome}`}>Remover</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-right font-bold pt-3" style={{ color: 'var(--color-text-primary)' }}>Valor total: {brl(total)}</p>
            </div>
          )}

          <div className="rounded-xl p-4 flex flex-col gap-3" style={{ backgroundColor: 'var(--color-bg-surface)' }}>
            <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>Adicionar item</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label htmlFor="pc-item-produto" className="text-sm font-medium" style={labelSty}>Do cadastro de Produtos</label>
                <select id="pc-item-produto" value={itemProductId} onChange={(e) => escolherProduto(e.target.value)} className={fieldCls} style={fieldSty}>
                  <option value="">Escolha um produto (opcional)</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.nome} ({p.unidade_medida})</option>)}
                </select>
              </div>
              <Input id="pc-item-nome" label="Ou digite o nome do item" value={itemNome} onChange={(e) => setItemNome(e.target.value)} />
              <Input id="pc-item-qtd" label="Quantidade" type="number" min="0.01" step="any" value={itemQtd} onChange={(e) => setItemQtd(e.target.value)} />
              <Input id="pc-item-preco" label="Preço unitário (R$)" value={itemPreco} onChange={(e) => setItemPreco(e.target.value)} inputMode="decimal" placeholder="0,00" />
            </div>
            <div className="flex justify-end">
              <Button type="button" variant="secondary" onClick={adicionar}>Adicionar</Button>
            </div>
          </div>
        </Secao>

        <Secao titulo="Observações" descricao="Anotações internas deste pedido.">
          <div className="flex flex-col gap-1">
            <label htmlFor="pc-obs" className="text-sm font-medium" style={labelSty}>Observações</label>
            <textarea id="pc-obs" value={observacao} onChange={(e) => setObservacao(e.target.value)} rows={3} className={areaCls} style={fieldSty} placeholder="Condições, prazo de pagamento, instruções..." />
          </div>
        </Secao>

        <div className="flex justify-end gap-2 pb-4">
          <Button type="button" variant="secondary" onClick={() => router.push(voltarPara)} disabled={salvando}>Cancelar</Button>
          <Button type="submit" loading={salvando}>Salvar</Button>
        </div>
      </form>
    </div>
  )
}
