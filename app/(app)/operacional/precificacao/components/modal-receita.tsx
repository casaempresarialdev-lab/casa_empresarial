'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { toast } from '@/lib/toast'
import { aplicarPrecoAction, salvarCustoAction, salvarReceitaAction, type ReceitaItemInput } from '../actions'
import type { ExternalCost, ProdutoPrecificavel, RecipeItem } from '../queries'

interface Props {
  open: boolean
  onClose: () => void
  companyId: string
  produto: ProdutoPrecificavel | null
  produtos: ProdutoPrecificavel[]
  custosExternos: ExternalCost[]
  recipeItems: RecipeItem[]
}

type Linha = { chave: string; ingrediente_tipo: 'produto' | 'custo_externo'; ingrediente_id: string; quantidade: string }

const labelStyle = { color: 'var(--color-text-secondary)', fontSize: '0.75rem', fontWeight: 500, marginBottom: 4, display: 'block' }

function formatBRL(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function ModalReceita({ open, onClose, companyId, produto, produtos, custosExternos, recipeItems }: Props) {
  const router = useRouter()
  const [linhas, setLinhas] = useState<Linha[]>([])
  const [rendimento, setRendimento] = useState('')
  const [despesasPct, setDespesasPct] = useState('')
  const [impostosPct, setImpostosPct] = useState('')
  const [comissaoPct, setComissaoPct] = useState('')
  const [margemPct, setMargemPct] = useState('')
  const [loading, setLoading] = useState(false)
  const [aplicando, setAplicando] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open || !produto) return
    const existentes = recipeItems.filter((r) => r.product_id === produto.id)
    setLinhas(existentes.map((r) => ({
      chave: r.id,
      ingrediente_tipo: r.ingrediente_tipo,
      ingrediente_id: (r.ingrediente_tipo === 'produto' ? r.ingrediente_produto_id : r.ingrediente_custo_id) ?? '',
      quantidade: String(r.quantidade),
    })))
    setRendimento(produto.precificacao_rendimento != null ? String(produto.precificacao_rendimento) : '')
    setDespesasPct(produto.precificacao_despesas_pct != null ? String(produto.precificacao_despesas_pct) : '')
    setImpostosPct(produto.precificacao_impostos_pct != null ? String(produto.precificacao_impostos_pct) : '')
    setComissaoPct(produto.precificacao_comissao_pct != null ? String(produto.precificacao_comissao_pct) : '')
    setMargemPct(produto.precificacao_margem_pct != null ? String(produto.precificacao_margem_pct) : '')
    setError('')
  }, [open, produto, recipeItems])

  const ingredientesProduto = useMemo(() => produtos.filter((p) => p.id !== produto?.id), [produtos, produto])

  function addLinha() {
    setLinhas((prev) => [...prev, { chave: `novo-${Date.now()}-${prev.length}`, ingrediente_tipo: 'produto', ingrediente_id: '', quantidade: '' }])
  }
  function removerLinha(chave: string) {
    setLinhas((prev) => prev.filter((l) => l.chave !== chave))
  }
  function atualizarLinha(chave: string, patch: Partial<Linha>) {
    setLinhas((prev) => prev.map((l) => (l.chave === chave ? { ...l, ...patch } : l)))
  }

  function custoUnitarioIngrediente(l: Linha): number {
    if (l.ingrediente_tipo === 'produto') {
      return ingredientesProduto.find((p) => p.id === l.ingrediente_id)?.preco_custo ?? 0
    }
    return custosExternos.find((c) => c.id === l.ingrediente_id)?.valor_unitario ?? 0
  }

  const custoReceita = linhas.reduce((soma, l) => {
    const qtd = parseFloat(l.quantidade) || 0
    return soma + custoUnitarioIngrediente(l) * qtd
  }, 0)

  const custoTotal = linhas.length > 0 ? custoReceita : (produto?.preco_custo ?? 0)

  const rendimentoNum = parseFloat(rendimento)
  const custoPorUnidade = rendimentoNum > 0 ? custoTotal / rendimentoNum : custoTotal

  const despesas = parseFloat(despesasPct) || 0
  const impostos = parseFloat(impostosPct) || 0
  const comissao = parseFloat(comissaoPct) || 0
  const margem = parseFloat(margemPct) || 0
  const somaPercentuais = (despesas + impostos + comissao + margem) / 100
  const bloqueado = somaPercentuais >= 1
  const precoSugerido = bloqueado ? null : custoPorUnidade / (1 - somaPercentuais)

  function montarItens(): ReceitaItemInput[] {
    return linhas
      .filter((l) => l.ingrediente_id && parseFloat(l.quantidade) > 0)
      .map((l) => ({
        ingrediente_tipo: l.ingrediente_tipo,
        ingrediente_produto_id: l.ingrediente_tipo === 'produto' ? l.ingrediente_id : null,
        ingrediente_custo_id: l.ingrediente_tipo === 'custo_externo' ? l.ingrediente_id : null,
        quantidade: parseFloat(l.quantidade),
      }))
  }

  async function handleSalvarReceita(e: React.FormEvent) {
    e.preventDefault()
    if (!produto) return
    for (const l of linhas) {
      if (!l.ingrediente_id) { setError('Selecione o ingrediente em todas as linhas da receita.'); return }
      if (!parseFloat(l.quantidade) || parseFloat(l.quantidade) <= 0) { setError('Informe uma quantidade válida em todas as linhas.'); return }
    }
    setLoading(true)
    setError('')

    const result = await salvarReceitaAction(companyId, produto.id, montarItens(), {
      rendimento: rendimento ? parseFloat(rendimento) : null,
      despesas_pct: despesasPct ? parseFloat(despesasPct) : null,
      impostos_pct: impostosPct ? parseFloat(impostosPct) : null,
      comissao_pct: comissaoPct ? parseFloat(comissaoPct) : null,
      margem_pct: margemPct ? parseFloat(margemPct) : null,
    })

    setLoading(false)
    if ('error' in result) { setError(result.error ?? 'Erro ao salvar.'); return }
    router.refresh()
    onClose()
  }

  async function handleAplicarPreco() {
    if (!produto || precoSugerido === null) return
    setAplicando(true)
    const r = await toast.promise(aplicarPrecoAction(companyId, produto.id, precoSugerido), {
      loading: 'Aplicando preço...',
      success: 'Preço de venda atualizado no cadastro.',
      error: 'Não foi possível aplicar o preço.',
    })
    setAplicando(false)
    if (!('error' in r)) router.refresh()
  }

  async function handleSalvarCusto() {
    if (!produto) return
    setAplicando(true)
    const r = await toast.promise(salvarCustoAction(companyId, produto.id, custoPorUnidade), {
      loading: 'Salvando custo...',
      success: 'Preço de custo atualizado no cadastro.',
      error: 'Não foi possível salvar o custo.',
    })
    setAplicando(false)
    if (!('error' in r)) router.refresh()
  }

  if (!produto) return null

  return (
    <Modal open={open} onClose={onClose} title={`Precificação — ${produto.nome}`} className="sm:max-w-2xl">
      <form onSubmit={handleSalvarReceita} className="space-y-5">
        <div>
          <div className="flex items-center justify-between mb-2">
            <label style={labelStyle}>Receita (ingredientes)</label>
            <button type="button" onClick={addLinha} className="text-xs font-medium" style={{ color: 'var(--color-primary-darker)' }}>
              + Adicionar ingrediente
            </button>
          </div>

          {linhas.length === 0 && (
            <p className="text-xs p-3 rounded-lg" style={{ color: 'var(--color-text-muted)', backgroundColor: 'var(--color-bg-surface)' }}>
              Sem receita cadastrada — o custo usado será o preço de custo do próprio item ({formatBRL(produto.preco_custo ?? 0)}).
            </p>
          )}

          <div className="flex flex-col gap-2">
            {linhas.map((l) => (
              <div key={l.chave} className="flex flex-wrap items-end gap-2 p-2 rounded-lg" style={{ backgroundColor: 'var(--color-bg-surface)' }}>
                <select
                  value={l.ingrediente_tipo}
                  onChange={(e) => atualizarLinha(l.chave, { ingrediente_tipo: e.target.value as 'produto' | 'custo_externo', ingrediente_id: '' })}
                  className="px-2 py-2 rounded-lg border text-sm"
                  style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
                >
                  <option value="produto">Produto/insumo</option>
                  <option value="custo_externo">Custo externo</option>
                </select>

                <select
                  value={l.ingrediente_id}
                  onChange={(e) => atualizarLinha(l.chave, { ingrediente_id: e.target.value })}
                  className="flex-1 min-w-[160px] px-2 py-2 rounded-lg border text-sm"
                  style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
                >
                  <option value="">Selecione...</option>
                  {l.ingrediente_tipo === 'produto'
                    ? ingredientesProduto.map((p) => <option key={p.id} value={p.id}>{p.nome} ({formatBRL(p.preco_custo ?? 0)}/{p.unidade_medida})</option>)
                    : custosExternos.filter((c) => c.ativo || c.id === l.ingrediente_id).map((c) => <option key={c.id} value={c.id}>{c.nome} ({formatBRL(c.valor_unitario)}/{c.unidade})</option>)}
                </select>

                <input
                  type="number" min="0" step="0.0001" placeholder="Qtd."
                  value={l.quantidade}
                  onChange={(e) => atualizarLinha(l.chave, { quantidade: e.target.value })}
                  className="w-24 px-2 py-2 rounded-lg border text-sm"
                  style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
                />

                <span className="text-xs font-medium tabular-nums whitespace-nowrap" style={{ color: 'var(--color-text-muted)' }}>
                  {formatBRL(custoUnitarioIngrediente(l) * (parseFloat(l.quantidade) || 0))}
                </span>

                <button type="button" onClick={() => removerLinha(l.chave)} className="text-xs font-medium" style={{ color: 'var(--color-error)' }}>✕</button>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <Input label="Rendimento" type="number" min="0" step="0.0001" value={rendimento} onChange={(e) => setRendimento(e.target.value)} placeholder="Ex.: 20" />
          <Input label="Despesas %" type="number" min="0" step="0.01" value={despesasPct} onChange={(e) => setDespesasPct(e.target.value)} />
          <Input label="Impostos %" type="number" min="0" step="0.01" value={impostosPct} onChange={(e) => setImpostosPct(e.target.value)} />
          <Input label="Comissão %" type="number" min="0" step="0.01" value={comissaoPct} onChange={(e) => setComissaoPct(e.target.value)} />
          <Input label="Margem %" type="number" min="0" step="0.01" value={margemPct} onChange={(e) => setMargemPct(e.target.value)} />
        </div>
        <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
          Rendimento é quantas unidades a receita produz (deixe em branco se o custo já é por unidade).
        </p>

        <div className="app-card p-4 flex flex-col gap-2" style={{ backgroundColor: 'var(--color-primary-soft, #EED9C4)' }}>
          <div className="flex items-center justify-between text-sm">
            <span style={{ color: 'var(--color-text-secondary)' }}>Custo total da receita</span>
            <span className="font-semibold tabular-nums">{formatBRL(custoTotal)}</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span style={{ color: 'var(--color-text-secondary)' }}>Custo por unidade</span>
            <span className="font-semibold tabular-nums">{formatBRL(custoPorUnidade)}</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span style={{ color: 'var(--color-text-secondary)' }}>Soma dos percentuais</span>
            <span className="font-semibold tabular-nums">{(somaPercentuais * 100).toFixed(2)}%</span>
          </div>
          <div className="flex items-center justify-between pt-1 border-t" style={{ borderColor: 'rgba(0,0,0,0.08)' }}>
            <span className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>Preço sugerido</span>
            <span className="text-lg font-bold tabular-nums" style={{ color: 'var(--color-primary-darker)' }}>
              {bloqueado ? '—' : formatBRL(precoSugerido as number)}
            </span>
          </div>
          {bloqueado && (
            <p className="text-xs" style={{ color: 'var(--color-error)' }}>
              A soma dos percentuais não pode chegar a 100% — reduza despesas, impostos, comissão ou margem.
            </p>
          )}

          <div className="flex flex-wrap gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={handleSalvarCusto} loading={aplicando}>Salvar custo no cadastro</Button>
            <Button type="button" variant="ghost" onClick={handleAplicarPreco} loading={aplicando} disabled={bloqueado}>Aplicar preço ao cadastro</Button>
          </div>
        </div>

        {error && <p className="text-sm p-3 rounded-lg bg-red-50" style={{ color: 'var(--color-error)' }}>{error}</p>}

        <div className="flex gap-3 justify-end pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" loading={loading}>Salvar receita</Button>
        </div>
      </form>
    </Modal>
  )
}
