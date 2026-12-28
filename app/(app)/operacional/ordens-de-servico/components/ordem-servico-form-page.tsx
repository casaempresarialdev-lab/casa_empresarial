'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { TABLE_HEAD_STYLE, TABLE_WRAPPER_CLASS, TH_CLASS, ROW_CLASS, ROW_STYLE } from '@/components/ui/table-styles'
import { toast } from '@/lib/toast'
import { createServiceOrderAction, updateServiceOrderAction, type MaterialInput } from '../actions'
import type { OrdemServicoItem, ServiceOrder } from '../queries'
import { AUTORIZACAO_OPCOES, PRIORIDADE_OPCOES, brl, numOrdem } from './os-ui'

// Ordem de serviço em página inteira (protótipo: "← Voltar", seções Serviço, Itens a fazer,
// Ferramentas e materiais, Responsável e prioridade, Autorização, Custo e prazo; Salvar e Cancelar
// no fim). Substitui o antigo modal, com os mesmos campos.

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

interface Props {
  companyId: string
  order: ServiceOrder | null
  contacts: { id: string; nome: string; tipo: string }[]
  funcionarios: { id: string; nome: string }[]
  produtos: { id: string; nome: string; unidade_medida: string }[]
}

export function OrdemServicoFormPage({ companyId, order, contacts, funcionarios, produtos }: Props) {
  const router = useRouter()
  const editando = !!order
  const voltarPara = editando ? `/operacional/ordens-de-servico/${order!.id}` : '/operacional/ordens-de-servico'

  const [clienteId, setClienteId] = useState(order?.cliente_id ?? '')
  const [local, setLocal] = useState(order?.local ?? '')
  const [funcionarioId, setFuncionarioId] = useState(order?.funcionario_id ?? '')
  const [prioridade, setPrioridade] = useState<string>(order?.prioridade ?? 'media')
  const [autorizacao, setAutorizacao] = useState<string>(order?.autorizacao ?? 'nao_necessaria')
  const [custoEstimado, setCustoEstimado] = useState(order?.custo_estimado != null ? String(order.custo_estimado) : '')
  const [conclusaoEsperada, setConclusaoEsperada] = useState(order?.conclusao_esperada ?? '')
  const [data, setData] = useState(order?.data ?? new Date().toISOString().slice(0, 10))
  const [formaPagamento, setFormaPagamento] = useState(order?.forma_pagamento ?? '')
  const [observacao, setObservacao] = useState(order?.observacao ?? '')
  const [itens, setItens] = useState<OrdemServicoItem[]>(order?.itens ?? [])
  const [materiais, setMateriais] = useState<MaterialInput[]>((order?.materiais ?? []).map((m) => ({ product_id: m.product_id, quantidade: m.quantidade })))

  const [itemDescricao, setItemDescricao] = useState('')
  const [itemValor, setItemValor] = useState('')
  const [materialProdutoId, setMaterialProdutoId] = useState('')
  const [materialQuantidade, setMaterialQuantidade] = useState('')
  const [salvando, setSalvando] = useState(false)

  const valorTotal = itens.reduce((s, i) => s + i.valor, 0)

  function adicionarItem() {
    if (!itemDescricao.trim()) { toast.error('Descreva o serviço antes de adicionar.'); return }
    setItens((prev) => [...prev, { descricao: itemDescricao.trim(), valor: num(itemValor) || 0 }])
    setItemDescricao(''); setItemValor('')
  }
  const mudarValor = (i: number, v: string) => setItens((prev) => prev.map((it, k) => (k === i ? { ...it, valor: num(v) || 0 } : it)))

  function adicionarMaterial() {
    if (!materialProdutoId) { toast.error('Escolha o produto.'); return }
    const quantidade = num(materialQuantidade) || 0
    if (quantidade <= 0) { toast.error('Informe uma quantidade maior que zero.'); return }
    if (materiais.some((m) => m.product_id === materialProdutoId)) return
    setMateriais((prev) => [...prev, { product_id: materialProdutoId, quantidade }])
    setMaterialProdutoId(''); setMaterialQuantidade('')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSalvando(true)
    const fd = new FormData()
    fd.set('cliente_id', clienteId)
    fd.set('local', local)
    fd.set('funcionario_id', funcionarioId)
    fd.set('prioridade', prioridade)
    fd.set('autorizacao', autorizacao)
    fd.set('custo_estimado', custoEstimado ? String(num(custoEstimado) || 0) : '')
    fd.set('conclusao_esperada', conclusaoEsperada)
    fd.set('data', data)
    fd.set('forma_pagamento', formaPagamento)
    fd.set('observacao', observacao)
    fd.set('itens', JSON.stringify(itens))
    fd.set('materiais', JSON.stringify(materiais))
    const r = editando ? await updateServiceOrderAction(order!.id, companyId, fd) : await createServiceOrderAction(companyId, fd)
    setSalvando(false)
    if ('error' in r && r.error) { toast.error(r.error); return }
    toast(editando ? 'Ordem atualizada.' : 'Ordem criada.')
    const id = editando ? order!.id : ('id' in r ? r.id : null)
    router.push(id ? `/operacional/ordens-de-servico/${id}` : '/operacional/ordens-de-servico')
    router.refresh()
  }

  const titulo = editando ? `Editar ordem ${numOrdem(order!.numero)}` : 'Nova ordem de serviço'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Ordens de Serviço</h1>
        <Breadcrumb current={editando ? 'Editar' : undefined} segmentLabels={editando ? { [order!.id]: `OS ${numOrdem(order!.numero)}` } : undefined} />
      </div>

      <div>
        <button type="button" onClick={() => router.push(voltarPara)} className="inline-flex items-center gap-1 text-sm mb-2 hover:underline" style={{ color: 'var(--color-text-secondary)' }}>
          <Icon name="chevron-left" size={14} /> Voltar para <b>{editando ? `OS ${numOrdem(order!.numero)}` : 'Ordens de Serviço'}</b>
        </button>
        <h2 className="text-2xl font-extrabold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{titulo}</h2>
        <p className="text-sm max-w-[700px]" style={{ color: 'var(--color-text-muted)' }}>
          Só para serviços prestados. Toda ordem gera um pedido de venda ligado a ela.
          {editando && ' A etapa não muda aqui: ela avança pelas ações da página da ordem.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <Secao titulo="Serviço" descricao="Quem pediu e onde será feito.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Campo id="os-cliente" label="Cliente">
              <select id="os-cliente" value={clienteId} onChange={(e) => setClienteId(e.target.value)} className={fieldCls} style={fieldSty}>
                <option value="">Sem cliente</option>
                {contacts.map((c) => <option key={c.id} value={c.id}>{c.nome} ({c.tipo})</option>)}
              </select>
            </Campo>
            <Input id="os-local" label="Local da tarefa" value={local} onChange={(e) => setLocal(e.target.value)} hint="Endereço ou ponto de referência onde o serviço será feito." />
          </div>
        </Secao>

        <Secao titulo="Itens a fazer" descricao="O que será feito e cobrado do cliente. Todo item entra no pedido de venda ligado a esta ordem, e o valor da ordem é a soma dos itens.">
          {itens.length === 0 ? (
            <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm" style={{ borderColor: 'var(--color-card-border)', color: 'var(--color-text-muted)' }}>Nenhum item adicionado.</p>
          ) : (
            <div className={TABLE_WRAPPER_CLASS}>
              <table className="w-full text-sm">
                <thead style={TABLE_HEAD_STYLE}>
                  <tr>
                    <th className={TH_CLASS}>Serviço</th>
                    <th className={TH_CLASS}>Valor (R$)</th>
                    <th className={TH_CLASS}><span className="sr-only">Ações</span></th>
                  </tr>
                </thead>
                <tbody>
                  {itens.map((it, i) => (
                    <tr key={i} className={ROW_CLASS} style={ROW_STYLE}>
                      <td className="px-[14px] py-2 font-medium" style={{ color: 'var(--color-text-primary)' }}>{it.descricao}</td>
                      <td className="px-[14px] py-2">
                        <input type="text" inputMode="decimal" value={it.valor} onChange={(e) => mudarValor(i, e.target.value)} className={`${cellInput} w-32`} style={fieldSty} aria-label={`Valor de ${it.descricao}`} />
                      </td>
                      <td className="px-2 py-2 text-right">
                        <Button type="button" variant="ghost" onClick={() => setItens((prev) => prev.filter((_, k) => k !== i))} aria-label={`Remover ${it.descricao}`}>Remover</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-right font-bold pt-3" style={{ color: 'var(--color-text-primary)' }}>Valor cobrado do cliente: {brl(valorTotal)}</p>
            </div>
          )}
          <div className="rounded-xl p-4 flex flex-col gap-3" style={{ backgroundColor: 'var(--color-bg-surface)' }}>
            <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>Adicionar item</p>
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px] gap-3">
              <Input id="os-item-desc" label="Descrição do serviço" value={itemDescricao} onChange={(e) => setItemDescricao(e.target.value)} />
              <Input id="os-item-valor" label="Valor (R$)" value={itemValor} onChange={(e) => setItemValor(e.target.value)} inputMode="decimal" placeholder="0,00" />
            </div>
            <div className="flex justify-end"><Button type="button" variant="secondary" onClick={adicionarItem}>Adicionar</Button></div>
          </div>
        </Secao>

        <Secao titulo="Ferramentas e materiais" descricao="Tudo o que será usado na tarefa. Os itens vêm do cadastro de Produtos.">
          {materiais.length === 0 ? (
            <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm" style={{ borderColor: 'var(--color-card-border)', color: 'var(--color-text-muted)' }}>Nenhum material adicionado.</p>
          ) : (
            <div className={TABLE_WRAPPER_CLASS}>
              <table className="w-full text-sm">
                <thead style={TABLE_HEAD_STYLE}>
                  <tr>
                    <th className={TH_CLASS}>Item</th>
                    <th className={`${TH_CLASS} text-right`}>Quantidade</th>
                    <th className={TH_CLASS}><span className="sr-only">Ações</span></th>
                  </tr>
                </thead>
                <tbody>
                  {materiais.map((m) => {
                    const p = produtos.find((x) => x.id === m.product_id)
                    const nome = p?.nome ?? order?.materiais?.find((x) => x.product_id === m.product_id)?.produto?.nome ?? 'Produto removido'
                    return (
                      <tr key={m.product_id} className={ROW_CLASS} style={ROW_STYLE}>
                        <td className="px-[14px] py-2 font-medium" style={{ color: 'var(--color-text-primary)' }}>{nome}</td>
                        <td className="px-[14px] py-2 text-right tabular-nums">{m.quantidade} {p?.unidade_medida}</td>
                        <td className="px-2 py-2 text-right">
                          <Button type="button" variant="ghost" onClick={() => setMateriais((prev) => prev.filter((x) => x.product_id !== m.product_id))} aria-label={`Remover ${nome}`}>Remover</Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          <div className="rounded-xl p-4 flex flex-col gap-3" style={{ backgroundColor: 'var(--color-bg-surface)' }}>
            <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>Adicionar ferramenta ou material</p>
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px] gap-3">
              <Campo id="os-mat-prod" label="Produto">
                <select id="os-mat-prod" value={materialProdutoId} onChange={(e) => setMaterialProdutoId(e.target.value)} className={fieldCls} style={fieldSty}>
                  <option value="">Selecione o produto...</option>
                  {produtos.filter((p) => !materiais.some((m) => m.product_id === p.id)).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                </select>
              </Campo>
              <Input id="os-mat-qtd" label="Quantidade" value={materialQuantidade} onChange={(e) => setMaterialQuantidade(e.target.value)} inputMode="decimal" />
            </div>
            <div className="flex justify-end"><Button type="button" variant="secondary" onClick={adicionarMaterial}>Adicionar</Button></div>
          </div>
        </Secao>

        <Secao titulo="Responsável e prioridade" descricao="Quem faz o serviço e o quanto ele é urgente.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Campo id="os-func" label="Funcionário designado" hint="Quem vai realizar a tarefa.">
              <select id="os-func" value={funcionarioId} onChange={(e) => setFuncionarioId(e.target.value)} className={fieldCls} style={fieldSty}>
                <option value="">Sem funcionário</option>
                {funcionarios.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
              </select>
            </Campo>
            <Campo id="os-prio" label="Nível de prioridade" hint="Ajuda a decidir o que fazer primeiro.">
              <select id="os-prio" value={prioridade} onChange={(e) => setPrioridade(e.target.value)} className={fieldCls} style={fieldSty}>
                {PRIORIDADE_OPCOES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </Campo>
          </div>
        </Secao>

        <Secao titulo="Autorização" descricao="Se o serviço precisa de aprovação antes de começar.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Campo id="os-aut" label="Autorização" hint="Use Aguardando autorização quando o cliente ainda precisa aprovar.">
              <select id="os-aut" value={autorizacao} onChange={(e) => setAutorizacao(e.target.value)} className={fieldCls} style={fieldSty}>
                {AUTORIZACAO_OPCOES.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
              </select>
            </Campo>
          </div>
        </Secao>

        <Secao titulo="Custo e prazo" descricao="Estimativas para planejar o trabalho.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input id="os-custo" label="Custo estimado para realizar (R$)" value={custoEstimado} onChange={(e) => setCustoEstimado(e.target.value)} inputMode="decimal" placeholder="0,00" hint="Quanto se espera gastar para executar o serviço." />
            <Input id="os-prev" label="Data de conclusão esperada" type="date" value={conclusaoEsperada} onChange={(e) => setConclusaoEsperada(e.target.value)} hint="A data real é marcada quando o serviço for concluído." />
          </div>
        </Secao>

        <Secao titulo="Pagamento e observações" descricao="Data da ordem, como o cliente vai pagar e anotações internas.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input id="os-data" label="Data" type="date" value={data} onChange={(e) => setData(e.target.value)} />
            <Campo id="os-forma" label="Forma de pagamento">
              <select id="os-forma" value={formaPagamento} onChange={(e) => setFormaPagamento(e.target.value)} className={fieldCls} style={fieldSty}>
                <option value="">Selecionar...</option>
                <option value="dinheiro">Dinheiro</option>
                <option value="pix">Pix</option>
                <option value="credito">Cartão de crédito</option>
                <option value="debito">Cartão de débito</option>
                <option value="boleto">Boleto</option>
                <option value="outro">Outro</option>
              </select>
            </Campo>
            <div className="sm:col-span-2">
              <Campo id="os-obs" label="Observações">
                <textarea id="os-obs" value={observacao} onChange={(e) => setObservacao(e.target.value)} rows={3} className={areaCls} style={fieldSty} placeholder="Detalhes do serviço prestado..." />
              </Campo>
            </div>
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
