'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { TABLE_HEAD_STYLE, TABLE_WRAPPER_CLASS, TH_CLASS, ROW_CLASS, ROW_STYLE } from '@/components/ui/table-styles'
import { toast } from '@/lib/toast'
import { createSaleOrderAction, updateSaleOrderAction } from '../actions'
import type { PedidoVendaItem, SaleOrder } from '../queries'
import { STATUS_SELO, brl, numPedido } from './pv-ui'

// Pedido de venda em página inteira (protótipo: "← Voltar", seções Pedido de venda, Itens do pedido
// e Observações, Salvar e Cancelar no fim). Substitui o antigo modal, com os mesmos campos.

type Produto = { id: string; nome: string; preco_venda: number | null; unidade_medida: string }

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

function Campo({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium" style={labelSty}>{label}</label>
      {children}
      {hint && <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{hint}</p>}
    </div>
  )
}

const num = (v: string) => parseFloat(v.replace(',', '.'))
const sub = (qtd: number, preco: number) => parseFloat((qtd * preco).toFixed(2))

interface Props {
  companyId: string
  order: SaleOrder | null
  contacts: { id: string; nome: string; tipo: string }[]
  products: Produto[]
  vendedores: { id: string; nome: string }[]
}

export function PedidoVendaFormPage({ companyId, order, contacts, products, vendedores }: Props) {
  const router = useRouter()
  const editando = !!order
  const jaEntregue = order?.status === 'entregue'
  const voltarPara = editando ? `/operacional/pedidos-venda/${order!.id}` : '/operacional/pedidos-venda'

  const [clienteId, setClienteId] = useState(order?.cliente_id ?? '')
  const [vendedorId, setVendedorId] = useState(order?.vendedor_id ?? '')
  const [formaPagamento, setFormaPagamento] = useState(order?.forma_pagamento ?? '')
  const [parcelas, setParcelas] = useState(order?.parcelas ? String(order.parcelas) : '')
  const [data, setData] = useState(order?.data ?? new Date().toISOString().slice(0, 10))
  const [dataEntrega, setDataEntrega] = useState(order?.data_entrega ?? '')
  const [status, setStatus] = useState<string>(order?.status ?? 'orcamento')
  const [numeroNota, setNumeroNota] = useState(order?.numero_nota ?? '')
  const [desconto, setDesconto] = useState(order && order.desconto > 0 ? String(order.desconto) : '')
  const [frete, setFrete] = useState(order?.frete ? String(order.frete) : '')
  const [observacao, setObservacao] = useState(order?.observacao ?? '')
  const [itens, setItens] = useState<PedidoVendaItem[]>(order?.itens ?? [])

  const [itemProductId, setItemProductId] = useState('')
  const [itemNome, setItemNome] = useState('')
  const [itemQtd, setItemQtd] = useState('1')
  const [itemPreco, setItemPreco] = useState('')
  const [salvando, setSalvando] = useState(false)

  const subtotal = itens.reduce((s, i) => s + i.subtotal, 0)
  const descontoVal = num(desconto) || 0
  const freteVal = num(frete) || 0
  const total = Math.max(0, subtotal - descontoVal + freteVal)

  function escolherProduto(id: string) {
    setItemProductId(id)
    const p = products.find((x) => x.id === id)
    setItemNome(p?.nome ?? '')
    setItemPreco(p?.preco_venda != null ? String(p.preco_venda) : '')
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
    fd.set('cliente_id', clienteId)
    fd.set('data', data)
    fd.set('data_entrega', dataEntrega)
    fd.set('status', status)
    fd.set('forma_pagamento', formaPagamento)
    fd.set('desconto', desconto)
    fd.set('frete', frete)
    fd.set('parcelas', parcelas)
    fd.set('vendedor_id', vendedorId)
    fd.set('numero_nota', numeroNota)
    fd.set('observacao', observacao)
    fd.set('itens', JSON.stringify(itens))
    const r = editando ? await updateSaleOrderAction(order!.id, fd) : await createSaleOrderAction(companyId, fd)
    setSalvando(false)
    if ('error' in r && r.error) { toast.error(r.error); return }
    toast(editando ? 'Pedido atualizado.' : 'Pedido criado.')
    const id = editando ? order!.id : ('id' in r ? r.id : null)
    router.push(id ? `/operacional/pedidos-venda/${id}` : '/operacional/pedidos-venda')
    router.refresh()
  }

  const titulo = editando ? `Editar pedido ${numPedido(order!.numero)}` : 'Novo pedido de venda'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Pedidos de Venda</h1>
        <Breadcrumb current={editando ? 'Editar' : undefined} segmentLabels={editando ? { [order!.id]: `Pedido ${numPedido(order!.numero)}` } : undefined} />
      </div>

      <div>
        <button type="button" onClick={() => router.push(voltarPara)} className="inline-flex items-center gap-1 text-sm mb-2 hover:underline" style={{ color: 'var(--color-text-secondary)' }}>
          <Icon name="chevron-left" size={14} /> Voltar para <b>{editando ? `Pedido ${numPedido(order!.numero)}` : 'Pedidos de Venda'}</b>
        </button>
        <h2 className="text-2xl font-extrabold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{titulo}</h2>
        <p className="text-sm max-w-[700px]" style={{ color: 'var(--color-text-muted)' }}>
          Serviços não entram aqui: são vendidos pela Ordem de Serviço.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <Secao titulo="Pedido de venda" descricao="Quem compra, quem vendeu e como o cliente vai pagar.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Campo id="pv-cliente" label="Cliente" hint={contacts.length === 0 ? 'Nenhum contato cadastrado. Cadastre em Operacional → Contatos.' : undefined}>
                <select id="pv-cliente" value={clienteId} onChange={(e) => setClienteId(e.target.value)} className={fieldCls} style={fieldSty}>
                  <option value="">Sem cliente</option>
                  {contacts.map((c) => <option key={c.id} value={c.id}>{c.nome} ({c.tipo})</option>)}
                </select>
              </Campo>
            </div>
            <Campo id="pv-vendedor" label="Vendedor" hint="Quem fez a venda.">
              <select id="pv-vendedor" value={vendedorId} onChange={(e) => setVendedorId(e.target.value)} className={fieldCls} style={fieldSty}>
                <option value="">Sem vendedor</option>
                {vendedores.map((v) => <option key={v.id} value={v.id}>{v.nome}</option>)}
              </select>
            </Campo>
            <Campo id="pv-status" label="Etapa" hint={jaEntregue ? 'Pedido entregue: o estoque e o recebimento já foram lançados.' : 'Para marcar como entregue, use o botão "Marcar entregue" na página do pedido.'}>
              <select id="pv-status" value={status} onChange={(e) => setStatus(e.target.value)} disabled={jaEntregue} className={fieldCls} style={fieldSty}>
                {(Object.keys(STATUS_SELO) as SaleOrder['status'][]).filter((s) => s !== 'entregue' || jaEntregue).map((s) => <option key={s} value={s}>{STATUS_SELO[s].texto}</option>)}
              </select>
            </Campo>
            <Campo id="pv-forma" label="Forma de pagamento" hint="Como o cliente vai pagar.">
              <select id="pv-forma" value={formaPagamento} onChange={(e) => setFormaPagamento(e.target.value)} className={fieldCls} style={fieldSty}>
                <option value="">Selecionar...</option>
                <option value="dinheiro">Dinheiro</option>
                <option value="pix">Pix</option>
                <option value="credito">Cartão de crédito</option>
                <option value="debito">Cartão de débito</option>
                <option value="boleto">Boleto</option>
                <option value="outro">Outro</option>
              </select>
            </Campo>
            <Input id="pv-parcelas" label="Parcelas" type="number" min="1" value={parcelas} onChange={(e) => setParcelas(e.target.value)} placeholder="1" />
            <Input id="pv-data" label="Data do pedido" type="date" value={data} onChange={(e) => setData(e.target.value)} />
            <Input id="pv-entrega" label="Previsão de entrega" type="date" value={dataEntrega} onChange={(e) => setDataEntrega(e.target.value)} />
            <Input id="pv-nota" label="Número da nota fiscal" value={numeroNota} onChange={(e) => setNumeroNota(e.target.value)} placeholder="Ex.: 12345" />
          </div>
        </Secao>

        <Secao titulo="Itens do pedido" descricao="O que está sendo vendido, com a quantidade e o preço de cada item. O preço sugerido é o preço de venda cadastrado e pode ser ajustado.">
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
            </div>
          )}

          <div className="rounded-xl p-4 flex flex-col gap-3" style={{ backgroundColor: 'var(--color-bg-surface)' }}>
            <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>Adicionar item</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Campo id="pv-item-produto" label="Do cadastro de Produtos">
                <select id="pv-item-produto" value={itemProductId} onChange={(e) => escolherProduto(e.target.value)} className={fieldCls} style={fieldSty}>
                  <option value="">Escolha um produto (opcional)</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.nome} ({p.unidade_medida})</option>)}
                </select>
              </Campo>
              <Input id="pv-item-nome" label="Ou digite o nome do item" value={itemNome} onChange={(e) => setItemNome(e.target.value)} />
              <Input id="pv-item-qtd" label="Quantidade" type="number" min="0.01" step="any" value={itemQtd} onChange={(e) => setItemQtd(e.target.value)} />
              <Input id="pv-item-preco" label="Preço unitário (R$)" value={itemPreco} onChange={(e) => setItemPreco(e.target.value)} inputMode="decimal" placeholder="0,00" />
            </div>
            <div className="flex justify-end">
              <Button type="button" variant="secondary" onClick={adicionar}>Adicionar</Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input id="pv-desconto" label="Desconto (R$)" value={desconto} onChange={(e) => setDesconto(e.target.value)} placeholder="0,00" inputMode="decimal" />
            <Input id="pv-frete" label="Frete (R$)" value={frete} onChange={(e) => setFrete(e.target.value)} placeholder="0,00" inputMode="decimal" />
          </div>

          <dl className="ml-auto w-full max-w-xs text-sm space-y-1">
            <div className="flex justify-between" style={{ color: 'var(--color-text-secondary)' }}><dt>Subtotal</dt><dd className="tabular-nums">{brl(subtotal)}</dd></div>
            {descontoVal > 0 && <div className="flex justify-between" style={{ color: '#B91C1C' }}><dt>Desconto</dt><dd className="tabular-nums">−{brl(descontoVal)}</dd></div>}
            {freteVal > 0 && <div className="flex justify-between" style={{ color: 'var(--color-text-secondary)' }}><dt>Frete</dt><dd className="tabular-nums">+{brl(freteVal)}</dd></div>}
            <div className="flex justify-between font-bold pt-1" style={{ color: 'var(--color-text-primary)' }}><dt>Valor total</dt><dd className="tabular-nums">{brl(total)}</dd></div>
          </dl>
        </Secao>

        <Secao titulo="Observações" descricao="Anotações internas deste pedido.">
          <Campo id="pv-obs" label="Observações">
            <textarea id="pv-obs" value={observacao} onChange={(e) => setObservacao(e.target.value)} rows={3} className={areaCls} style={fieldSty} placeholder="Exemplo: combinado de entrega, condição especial ou lembrete." />
          </Campo>
        </Secao>

        <div className="flex justify-end gap-2 pb-4">
          <Button type="button" variant="secondary" onClick={() => router.push(voltarPara)} disabled={salvando}>Cancelar</Button>
          <Button type="submit" loading={salvando}>Salvar</Button>
        </div>
      </form>
    </div>
  )
}
