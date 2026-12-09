'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { createServiceOrderAction, updateServiceOrderAction, type MaterialInput } from '../actions'
import type { ServiceOrder, OrdemServicoItem } from '../queries'

interface Props {
  open: boolean
  onClose: () => void
  companyId: string
  order: ServiceOrder | null
  contacts: { id: string; nome: string; tipo: string }[]
  funcionarios: { id: string; nome: string }[]
  produtos: { id: string; nome: string; unidade_medida: string }[]
}

function formatBRL(val: number) {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

const PRIORIDADE_OPCOES = [
  { value: 'baixa', label: 'Baixa' },
  { value: 'media', label: 'Média' },
  { value: 'alta', label: 'Alta' },
  { value: 'urgente', label: 'Urgente' },
]
const AUTORIZACAO_OPCOES = [
  { value: 'nao_necessaria', label: 'Não necessária' },
  { value: 'aguardando', label: 'Aguardando autorização' },
  { value: 'autorizada', label: 'Autorizada' },
  { value: 'recusada', label: 'Recusada' },
]

export function ModalOrdemServico({ open, onClose, companyId, order, contacts, funcionarios, produtos }: Props) {
  const router = useRouter()
  const isEdit = !!order

  const [tab, setTab] = useState<'dados' | 'itens' | 'materiais'>('dados')
  const [clienteId, setClienteId] = useState('')
  const [local, setLocal] = useState('')
  const [funcionarioId, setFuncionarioId] = useState('')
  const [prioridade, setPrioridade] = useState('media')
  const [autorizacao, setAutorizacao] = useState('nao_necessaria')
  const [custoEstimado, setCustoEstimado] = useState('')
  const [conclusaoEsperada, setConclusaoEsperada] = useState('')
  const [data, setData] = useState('')
  const [formaPagamento, setFormaPagamento] = useState('')
  const [observacao, setObservacao] = useState('')
  const [itens, setItens] = useState<OrdemServicoItem[]>([])
  const [materiais, setMateriais] = useState<MaterialInput[]>([])

  const [itemDescricao, setItemDescricao] = useState('')
  const [itemValor, setItemValor] = useState('')
  const [materialProdutoId, setMaterialProdutoId] = useState('')
  const [materialQuantidade, setMaterialQuantidade] = useState('')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const valorTotal = itens.reduce((sum, i) => sum + i.valor, 0)

  useEffect(() => {
    if (!open) return
    setError('')
    setTab('dados')
    if (order) {
      setClienteId(order.cliente_id ?? '')
      setLocal(order.local ?? '')
      setFuncionarioId(order.funcionario_id ?? '')
      setPrioridade(order.prioridade)
      setAutorizacao(order.autorizacao)
      setCustoEstimado(order.custo_estimado != null ? String(order.custo_estimado) : '')
      setConclusaoEsperada(order.conclusao_esperada ?? '')
      setData(order.data)
      setFormaPagamento(order.forma_pagamento ?? '')
      setObservacao(order.observacao ?? '')
      setItens(order.itens ?? [])
      setMateriais((order.materiais ?? []).map((m) => ({ product_id: m.product_id, quantidade: m.quantidade })))
    } else {
      setClienteId(''); setLocal(''); setFuncionarioId(''); setPrioridade('media'); setAutorizacao('nao_necessaria')
      setCustoEstimado(''); setConclusaoEsperada(''); setData(new Date().toISOString().slice(0, 10))
      setFormaPagamento(''); setObservacao(''); setItens([]); setMateriais([])
    }
    setItemDescricao(''); setItemValor(''); setMaterialProdutoId(''); setMaterialQuantidade('')
  }, [open, order])

  function addItem() {
    if (!itemDescricao.trim()) return
    const valor = parseFloat(itemValor.replace(',', '.')) || 0
    setItens((prev) => [...prev, { descricao: itemDescricao.trim(), valor }])
    setItemDescricao(''); setItemValor('')
  }
  function removeItem(idx: number) { setItens((prev) => prev.filter((_, i) => i !== idx)) }
  function updateItemValor(idx: number, val: string) {
    const valor = parseFloat(val.replace(',', '.')) || 0
    setItens((prev) => prev.map((item, i) => (i === idx ? { ...item, valor } : item)))
  }

  function addMaterial() {
    if (!materialProdutoId) return
    const quantidade = parseFloat(materialQuantidade.replace(',', '.')) || 0
    if (quantidade <= 0) return
    if (materiais.some((m) => m.product_id === materialProdutoId)) return
    setMateriais((prev) => [...prev, { product_id: materialProdutoId, quantidade }])
    setMaterialProdutoId(''); setMaterialQuantidade('')
  }
  function removeMaterial(productId: string) { setMateriais((prev) => prev.filter((m) => m.product_id !== productId)) }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const fd = new FormData()
    fd.set('cliente_id', clienteId)
    fd.set('local', local)
    fd.set('funcionario_id', funcionarioId)
    fd.set('prioridade', prioridade)
    fd.set('autorizacao', autorizacao)
    fd.set('custo_estimado', custoEstimado)
    fd.set('conclusao_esperada', conclusaoEsperada)
    fd.set('data', data)
    fd.set('forma_pagamento', formaPagamento)
    fd.set('observacao', observacao)
    fd.set('itens', JSON.stringify(itens))
    fd.set('materiais', JSON.stringify(materiais))

    const result = isEdit
      ? await updateServiceOrderAction(order!.id, companyId, fd)
      : await createServiceOrderAction(companyId, fd)

    setLoading(false)
    if ('error' in result) { setError(result.error ?? 'Erro ao salvar.'); return }
    router.refresh()
    onClose()
  }

  const labelStyle = { color: 'var(--color-text-secondary)', fontSize: '0.75rem', fontWeight: 500, marginBottom: 4, display: 'block' }
  const selectStyle = { borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }
  const tabStyle = (active: boolean) => ({
    padding: '6px 16px', borderRadius: 8, fontSize: '0.8rem', fontWeight: 500,
    backgroundColor: active ? 'var(--color-primary)' : 'transparent',
    color: active ? 'var(--color-primary-darker)' : 'var(--color-text-muted)',
    cursor: 'pointer', border: 'none',
  })

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? `Editar OS #${String(order!.numero).padStart(3, '0')}` : 'Nova Ordem de Serviço'} className="sm:max-w-lg">
      <form onSubmit={handleSubmit} className="space-y-4">

        <div className="flex gap-1 p-1 rounded-lg flex-wrap" style={{ backgroundColor: 'var(--color-bg-surface)' }}>
          <button type="button" style={tabStyle(tab === 'dados')} onClick={() => setTab('dados')}>Dados da OS</button>
          <button type="button" style={tabStyle(tab === 'itens')} onClick={() => setTab('itens')}>
            Itens do serviço {itens.length > 0 && `(${itens.length})`}
          </button>
          <button type="button" style={tabStyle(tab === 'materiais')} onClick={() => setTab('materiais')}>
            Materiais {materiais.length > 0 && `(${materiais.length})`}
          </button>
        </div>

        {tab === 'dados' && (
          <div className="space-y-3">
            <div>
              <label style={labelStyle}>Cliente</label>
              <select value={clienteId} onChange={(e) => setClienteId(e.target.value)} className="w-full px-3 py-2 rounded-lg border text-sm" style={selectStyle}>
                <option value="">Sem cliente</option>
                {contacts.map((c) => <option key={c.id} value={c.id}>{c.nome} ({c.tipo})</option>)}
              </select>
            </div>

            <Input label="Local da tarefa" value={local} onChange={(e) => setLocal(e.target.value)} />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label style={labelStyle}>Funcionário designado</label>
                <select value={funcionarioId} onChange={(e) => setFuncionarioId(e.target.value)} className="w-full px-3 py-2 rounded-lg border text-sm" style={selectStyle}>
                  <option value="">Sem funcionário</option>
                  {funcionarios.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Prioridade</label>
                <select value={prioridade} onChange={(e) => setPrioridade(e.target.value)} className="w-full px-3 py-2 rounded-lg border text-sm" style={selectStyle}>
                  {PRIORIDADE_OPCOES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label style={labelStyle}>Autorização</label>
              <select value={autorizacao} onChange={(e) => setAutorizacao(e.target.value)} className="w-full px-3 py-2 rounded-lg border text-sm" style={selectStyle}>
                {AUTORIZACAO_OPCOES.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Input label="Custo estimado (R$)" type="number" min="0" step="0.01" value={custoEstimado} onChange={(e) => setCustoEstimado(e.target.value)} />
              <Input label="Conclusão esperada" type="date" value={conclusaoEsperada} onChange={(e) => setConclusaoEsperada(e.target.value)} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Input label="Data" type="date" value={data} onChange={(e) => setData(e.target.value)} />
              <div>
                <label style={labelStyle}>Forma de pagamento</label>
                <select value={formaPagamento} onChange={(e) => setFormaPagamento(e.target.value)} className="w-full px-3 py-2 rounded-lg border text-sm" style={selectStyle}>
                  <option value="">Selecionar...</option>
                  <option value="dinheiro">Dinheiro</option>
                  <option value="pix">Pix</option>
                  <option value="credito">Cartão de Crédito</option>
                  <option value="debito">Cartão de Débito</option>
                  <option value="boleto">Boleto</option>
                  <option value="outro">Outro</option>
                </select>
              </div>
            </div>

            <div>
              <label style={labelStyle}>Observação</label>
              <textarea
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                rows={3}
                placeholder="Detalhes do serviço prestado..."
                className="w-full px-3 py-2 rounded-lg border text-sm resize-none"
                style={selectStyle}
              />
            </div>

            {isEdit && (
              <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                A etapa no quadro só muda arrastando o cartão (ou pelos botões de mover), não aqui.
              </p>
            )}
          </div>
        )}

        {tab === 'itens' && (
          <div className="space-y-3">
            <div className="p-3 rounded-lg" style={{ backgroundColor: 'var(--color-bg-surface)' }}>
              <p className="text-xs font-medium mb-2" style={{ color: 'var(--color-text-secondary)' }}>Adicionar item</p>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <Input value={itemDescricao} onChange={(e) => setItemDescricao(e.target.value)} placeholder="Descrição do serviço *" />
                </div>
                <Input value={itemValor} onChange={(e) => setItemValor(e.target.value)} placeholder="Valor (R$)" inputMode="decimal" />
              </div>
              <Button type="button" onClick={addItem} className="w-full mt-2">+ Adicionar</Button>
            </div>

            {itens.length === 0 ? (
              <p className="text-sm text-center py-4" style={{ color: 'var(--color-text-muted)' }}>Nenhum item adicionado.</p>
            ) : (
              <div className="space-y-2">
                {itens.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2 px-3 py-2 rounded-lg border" style={{ borderColor: 'var(--color-bg-surface)' }}>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate" style={{ color: 'var(--color-text-primary)' }}>{item.descricao}</p>
                    </div>
                    <input type="text" value={item.valor} onChange={(e) => updateItemValor(idx, e.target.value)} className="w-24 px-2 py-1 rounded border text-sm text-right" style={{ borderColor: 'var(--color-bg-surface)' }} />
                    <button type="button" onClick={() => removeItem(idx)} className="text-sm hover:text-red-500 transition-colors flex-shrink-0" style={{ color: 'var(--color-text-muted)' }}>✕</button>
                  </div>
                ))}
                <div className="pt-2 border-t flex justify-between text-sm font-bold" style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}>
                  <span>Valor cobrado do cliente</span><span>{formatBRL(valorTotal)}</span>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'materiais' && (
          <div className="space-y-3">
            <div className="p-3 rounded-lg" style={{ backgroundColor: 'var(--color-bg-surface)' }}>
              <p className="text-xs font-medium mb-2" style={{ color: 'var(--color-text-secondary)' }}>Adicionar material ou ferramenta</p>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <select value={materialProdutoId} onChange={(e) => setMaterialProdutoId(e.target.value)} className="w-full px-3 py-2 rounded-lg border text-sm" style={selectStyle}>
                    <option value="">Selecione o produto...</option>
                    {produtos.filter((p) => !materiais.some((m) => m.product_id === p.id)).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                  </select>
                </div>
                <Input value={materialQuantidade} onChange={(e) => setMaterialQuantidade(e.target.value)} placeholder="Qtd." inputMode="decimal" />
              </div>
              <Button type="button" onClick={addMaterial} className="w-full mt-2">+ Adicionar</Button>
            </div>

            {materiais.length === 0 ? (
              <p className="text-sm text-center py-4" style={{ color: 'var(--color-text-muted)' }}>Nenhum material adicionado.</p>
            ) : (
              <div className="space-y-2">
                {materiais.map((m) => {
                  const produto = produtos.find((p) => p.id === m.product_id)
                  return (
                    <div key={m.product_id} className="flex items-center gap-2 px-3 py-2 rounded-lg border" style={{ borderColor: 'var(--color-bg-surface)' }}>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate" style={{ color: 'var(--color-text-primary)' }}>{produto?.nome ?? 'Produto removido'}</p>
                      </div>
                      <span className="text-sm tabular-nums" style={{ color: 'var(--color-text-muted)' }}>{m.quantidade} {produto?.unidade_medida}</span>
                      <button type="button" onClick={() => removeMaterial(m.product_id)} className="text-sm hover:text-red-500 transition-colors flex-shrink-0" style={{ color: 'var(--color-text-muted)' }}>✕</button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {error && <p className="text-sm p-3 rounded-lg bg-red-50" style={{ color: 'var(--color-error)' }}>{error}</p>}

        <div className="flex gap-3 justify-end pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" loading={loading}>{isEdit ? 'Salvar alterações' : 'Criar ordem'}</Button>
        </div>
      </form>
    </Modal>
  )
}
