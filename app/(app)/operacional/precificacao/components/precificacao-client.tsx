'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { TABLE_HEAD_STYLE, TABLE_WRAPPER_CLASS, TH_CLASS, ROW_CLASS, ROW_STYLE } from '@/components/ui/table-styles'
import { toast } from '@/lib/toast'
import { aplicarPrecoAction, salvarCustoAction, salvarReceitaAction, type ReceitaItemInput } from '../actions'
import type { ExternalCost, ProdutoPrecificavel, RecipeItem } from '../queries'

// Precificação no formato do protótipo: uma página só, com os cartões Item a precificar, Receita e
// custos, Dados do cálculo e Resultado. Preço = custo ÷ (1 − (despesas + impostos + comissão + margem)).
// Os botões Aplicar preço e Salvar custo também gravam a receita, o rendimento e os percentuais.

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const pct = (v: number) => `${v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`
const num = (v: string) => parseFloat(v.replace(',', '.'))
const txt = (v: number | null) => (v == null ? '' : String(v).replace('.', ','))

const UNIDADE_CUSTO: Record<ExternalCost['unidade'], string> = {
  litro: 'litro', quilo: 'quilo', hora: 'hora', mes: 'mês', km: 'km', botijao: 'botijão', unidade: 'unidade',
}

const fieldCls = 'h-10 w-full rounded-lg border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]'
const fieldSty = { borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', backgroundColor: '#fff' }
const labelCls = 'text-sm font-semibold'
const labelSty = { color: 'var(--color-text-primary)' }

type Linha = { chave: string; tipo: 'produto' | 'custo_externo'; id: string; quantidade: string }
type Estado = { linhas: Linha[]; rendimento: string; despesas: string; impostos: string; comissao: string; margem: string }

function Cartao({ titulo, descricao, children }: { titulo: string; descricao?: string; children: React.ReactNode }) {
  return (
    <section className="app-card p-5 flex flex-col gap-4">
      <div>
        <h2 className="font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{titulo}</h2>
        {descricao && <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>{descricao}</p>}
      </div>
      {children}
    </section>
  )
}

function estadoInicial(p: ProdutoPrecificavel, receita: RecipeItem[]): Estado {
  return {
    linhas: receita.filter((r) => r.product_id === p.id).map((r) => ({
      chave: r.id,
      tipo: r.ingrediente_tipo,
      id: (r.ingrediente_tipo === 'produto' ? r.ingrediente_produto_id : r.ingrediente_custo_id) ?? '',
      quantidade: txt(r.quantidade),
    })),
    rendimento: p.precificacao_rendimento != null ? txt(p.precificacao_rendimento) : '1',
    despesas: txt(p.precificacao_despesas_pct),
    impostos: txt(p.precificacao_impostos_pct),
    comissao: txt(p.precificacao_comissao_pct),
    margem: txt(p.precificacao_margem_pct),
  }
}

interface Props {
  produtos: ProdutoPrecificavel[]
  custosExternos: ExternalCost[]
  receitaItems: RecipeItem[]
  companyId: string
  itemInicial: string | null
}

export function PrecificacaoClient({ produtos, custosExternos, receitaItems, companyId, itemInicial }: Props) {
  const router = useRouter()
  const [itemId, setItemId] = useState(() => (itemInicial && produtos.some((p) => p.id === itemInicial) ? itemInicial : produtos[0]?.id ?? ''))
  const [alterado, setAlterado] = useState(false)
  const [trocarPara, setTrocarPara] = useState<string | null>(null)
  const produto = produtos.find((p) => p.id === itemId) ?? null

  function escolher(id: string) {
    if (id === itemId) return
    if (alterado) { setTrocarPara(id); return }
    aplicarTroca(id)
  }
  function aplicarTroca(id: string) {
    setItemId(id)
    setAlterado(false)
    setTrocarPara(null)
    router.replace(`/operacional/precificacao?item=${id}`, { scroll: false })
  }

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Precificação</h1>
        <Breadcrumb />
      </div>
      <p className="text-sm mb-5 max-w-[760px]" style={{ color: 'var(--color-text-muted)' }}>
        Descubra quanto custa fazer cada produto ou serviço e qual preço cobre esse custo, as despesas, os impostos e a comissão,
        deixando a margem de contribuição que você quer. Monte a receita com itens do estoque.
      </p>

      <div className="flex flex-col gap-4">
        <Cartao titulo="Item a precificar" descricao="Escolha um produto ou serviço cadastrado.">
          {produtos.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Nenhum produto ou serviço ativo cadastrado ainda. Cadastre em Operacional → Produtos e Serviços.</p>
          ) : (
            <div className="flex flex-col gap-1 max-w-[360px]">
              <label htmlFor="pc-item" className={labelCls} style={labelSty}>Produto ou serviço</label>
              <select id="pc-item" value={itemId} onChange={(e) => escolher(e.target.value)} className={fieldCls} style={fieldSty}>
                {produtos.map((p) => <option key={p.id} value={p.id}>{p.nome}{p.tipo === 'servico' ? ' (serviço)' : ''}</option>)}
              </select>
            </div>
          )}
        </Cartao>

        {produto && (
          <EditorPreco
            key={produto.id}
            companyId={companyId}
            produto={produto}
            produtos={produtos}
            custosExternos={custosExternos}
            receitaItems={receitaItems}
            onAlterado={setAlterado}
          />
        )}
      </div>

      <ConfirmDialog
        open={!!trocarPara}
        onClose={() => setTrocarPara(null)}
        onConfirm={() => { if (trocarPara) aplicarTroca(trocarPara) }}
        title="Trocar de item sem salvar?"
        confirmLabel="Trocar sem salvar"
        message={<p>As mudanças na receita e nos percentuais de <strong>{produto?.nome}</strong> ainda não foram salvas. Elas são gravadas pelos botões Aplicar preço ao cadastro ou Salvar custo no cadastro.</p>}
      />
    </>
  )
}

function EditorPreco({ companyId, produto, produtos, custosExternos, receitaItems, onAlterado }: {
  companyId: string
  produto: ProdutoPrecificavel
  produtos: ProdutoPrecificavel[]
  custosExternos: ExternalCost[]
  receitaItems: RecipeItem[]
  onAlterado: (v: boolean) => void
}) {
  const router = useRouter()
  const [base, setBase] = useState<Estado>(() => estadoInicial(produto, receitaItems))
  const [e, setE] = useState<Estado>(base)
  const [novoId, setNovoId] = useState('')
  const [novaQtd, setNovaQtd] = useState('1')
  const [salvando, setSalvando] = useState<'preco' | 'custo' | null>(null)

  const alterado = JSON.stringify(e) !== JSON.stringify(base)
  useEffect(() => { onAlterado(alterado) }, [alterado, onAlterado])

  const ingredientes = useMemo(() => produtos.filter((p) => p.id !== produto.id && p.tipo === 'produto'), [produtos, produto.id])
  const prodDe = (id: string) => produtos.find((p) => p.id === id)
  const custoDe = (id: string) => custosExternos.find((c) => c.id === id)

  function custoUnit(l: Linha) {
    return l.tipo === 'produto' ? prodDe(l.id)?.preco_custo ?? 0 : custoDe(l.id)?.valor_unitario ?? 0
  }

  const custoReceita = e.linhas.reduce((s, l) => s + custoUnit(l) * (num(l.quantidade) || 0), 0)
  const custoTotal = e.linhas.length > 0 ? custoReceita : produto.preco_custo ?? 0
  const rendimento = num(e.rendimento)
  const custoUnidade = rendimento > 0 ? custoTotal / rendimento : custoTotal

  const desp = num(e.despesas) || 0
  const imp = num(e.impostos) || 0
  const com = num(e.comissao) || 0
  const mar = num(e.margem) || 0
  const soma = desp + imp + com + mar
  const bloqueado = soma >= 100
  const preco = bloqueado ? 0 : custoUnidade / (1 - soma / 100)

  const precoAtual = produto.preco_venda ?? 0
  const margemAtual = precoAtual > 0 ? (1 - custoUnidade / precoAtual - (desp + imp + com) / 100) * 100 : null
  const cobre = precoAtual > 0 && precoAtual + 0.005 >= preco

  const set = (patch: Partial<Estado>) => setE((x) => ({ ...x, ...patch }))
  const mudarQtd = (chave: string, quantidade: string) => set({ linhas: e.linhas.map((l) => (l.chave === chave ? { ...l, quantidade } : l)) })
  const remover = (chave: string) => set({ linhas: e.linhas.filter((l) => l.chave !== chave) })

  function adicionar() {
    if (!novoId) { toast.error('Escolha o ingrediente.'); return }
    const q = num(novaQtd)
    if (!(q > 0)) { toast.error('Informe a quantidade usada.'); return }
    if (e.linhas.some((l) => l.tipo === 'produto' && l.id === novoId)) { toast.error('Esse ingrediente já está na receita. Ajuste a quantidade na linha dele.'); return }
    set({ linhas: [...e.linhas, { chave: `novo-${Date.now()}`, tipo: 'produto', id: novoId, quantidade: novaQtd }] })
    setNovoId(''); setNovaQtd('1')
  }

  async function salvarReceita() {
    for (const l of e.linhas) {
      if (!(num(l.quantidade) > 0)) { toast.error('Informe uma quantidade maior que zero em todos os ingredientes.'); return false }
    }
    if (e.rendimento && !(rendimento > 0)) { toast.error('O rendimento precisa ser maior que zero.'); return false }
    const itens: ReceitaItemInput[] = e.linhas.filter((l) => l.id).map((l) => ({
      ingrediente_tipo: l.tipo,
      ingrediente_produto_id: l.tipo === 'produto' ? l.id : null,
      ingrediente_custo_id: l.tipo === 'custo_externo' ? l.id : null,
      quantidade: num(l.quantidade),
    }))
    const nOuNull = (v: string) => (v.trim() ? num(v) : null)
    const r = await salvarReceitaAction(companyId, produto.id, itens, {
      rendimento: nOuNull(e.rendimento),
      despesas_pct: nOuNull(e.despesas),
      impostos_pct: nOuNull(e.impostos),
      comissao_pct: nOuNull(e.comissao),
      margem_pct: nOuNull(e.margem),
    })
    if ('error' in r && r.error) { toast.error(r.error); return false }
    return true
  }

  async function aplicarPreco() {
    if (bloqueado || !(preco > 0)) return
    setSalvando('preco')
    const ok = await salvarReceita()
    const r = ok ? await aplicarPrecoAction(companyId, produto.id, parseFloat(preco.toFixed(2))) : null
    setSalvando(null)
    if (!r) return
    if ('error' in r && r.error) { toast.error(r.error); return }
    toast(`Preço de ${produto.nome} atualizado para ${brl(parseFloat(preco.toFixed(2)))}. A receita e os percentuais foram salvos.`)
    setBase(e)
    router.refresh()
  }

  async function salvarCusto() {
    setSalvando('custo')
    const ok = await salvarReceita()
    const r = ok ? await salvarCustoAction(companyId, produto.id, parseFloat(custoUnidade.toFixed(4))) : null
    setSalvando(null)
    if (!r) return
    if ('error' in r && r.error) { toast.error(r.error); return }
    toast(`Custo de ${produto.nome} atualizado para ${brl(custoUnidade)}. A receita e os percentuais foram salvos.`)
    setBase(e)
    router.refresh()
  }

  const parcelas: [string, number][] = [
    ['Custo', custoUnidade],
    [`Despesas indiretas (${pct(desp)})`, preco * desp / 100],
    [`Impostos do Simples (${pct(imp)})`, preco * imp / 100],
    [`Comissão (${pct(com)})`, preco * com / 100],
    [`Margem de contribuição (${pct(mar)})`, preco * mar / 100],
  ]

  return (
    <>
      <Cartao titulo="Receita e custos" descricao="Some tudo o que é gasto para produzir o item. Os itens vêm dos produtos cadastrados.">
        {e.linhas.length === 0 ? (
          <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm" style={{ borderColor: 'var(--color-card-border)', color: 'var(--color-text-muted)' }}>
            Sem receita: o custo usado é o preço de custo do próprio item ({brl(produto.preco_custo ?? 0)}).
          </p>
        ) : (
          <div className={TABLE_WRAPPER_CLASS}>
            <table className="w-full text-sm">
              <thead style={TABLE_HEAD_STYLE}>
                <tr>
                  <th className={TH_CLASS}>Ingrediente</th>
                  <th className={TH_CLASS}>Quantidade</th>
                  <th className={TH_CLASS}>Custo</th>
                  <th className={TH_CLASS}><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {e.linhas.map((l) => {
                  const p = l.tipo === 'produto' ? prodDe(l.id) : null
                  const c = l.tipo === 'custo_externo' ? custoDe(l.id) : null
                  const nome = p?.nome ?? c?.nome ?? 'Item removido do cadastro'
                  const unidade = p?.unidade_medida ?? (c ? UNIDADE_CUSTO[c.unidade] : '')
                  return (
                    <tr key={l.chave} className={ROW_CLASS} style={ROW_STYLE}>
                      <td className="px-[14px] py-2.5">
                        <p style={{ color: 'var(--color-text-primary)' }}>{nome}</p>
                        <p className="text-xs" style={{ color: l.tipo === 'custo_externo' ? '#B45309' : 'var(--color-text-muted)' }}>
                          {l.tipo === 'produto' ? 'Produto do estoque' : 'Custo externo (não dá para adicionar novos)'}
                        </p>
                      </td>
                      <td className="px-[14px] py-2.5">
                        <span className="inline-flex items-center gap-2">
                          <input type="text" inputMode="decimal" value={l.quantidade} onChange={(ev) => mudarQtd(l.chave, ev.target.value)} aria-label={`Quantidade de ${nome}`}
                            className="h-9 w-20 rounded-lg border px-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]" style={fieldSty} />
                          <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{unidade}</span>
                        </span>
                      </td>
                      <td className="px-[14px] py-2.5 tabular-nums">{brl(custoUnit(l) * (num(l.quantidade) || 0))}</td>
                      <td className="px-2 py-2.5 text-right">
                        <Button type="button" variant="secondary" onClick={() => remover(l.chave)} aria-label={`Remover ${nome}`}>Remover</Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-3 items-end">
          <div className="flex flex-col gap-1">
            <label htmlFor="pc-novo" className={labelCls} style={labelSty}>Adicionar ingrediente</label>
            <select id="pc-novo" value={novoId} onChange={(ev) => setNovoId(ev.target.value)} className={fieldCls} style={fieldSty}>
              <option value="">Escolha um produto...</option>
              {ingredientes.map((p) => <option key={p.id} value={p.id}>{p.nome} ({brl(p.preco_custo ?? 0)}/{p.unidade_medida})</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="pc-qtd" className={labelCls} style={labelSty}>Quantidade usada</label>
            <input id="pc-qtd" type="text" inputMode="decimal" value={novaQtd} onChange={(ev) => setNovaQtd(ev.target.value)} className={fieldCls} style={fieldSty} />
          </div>
          <Button type="button" onClick={adicionar}>Adicionar</Button>
        </div>

        <dl className="grid grid-cols-[minmax(120px,160px)_1fr] gap-x-4 gap-y-3 text-sm items-center">
          <dt style={{ color: 'var(--color-text-muted)' }}>Custo total da receita</dt>
          <dd className="font-bold tabular-nums" style={{ color: 'var(--color-text-primary)' }}>{brl(custoTotal)}</dd>
          <dt><label htmlFor="pc-rend" className={labelCls} style={labelSty}>Rendimento da receita</label></dt>
          <dd className="flex items-center gap-2">
            <input id="pc-rend" type="text" inputMode="decimal" value={e.rendimento} onChange={(ev) => set({ rendimento: ev.target.value })}
              className="h-10 w-20 rounded-lg border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]" style={fieldSty} />
            <span style={{ color: 'var(--color-text-secondary)' }}>unidades</span>
          </dd>
          <dt style={{ color: 'var(--color-text-muted)' }}>Custo por unidade</dt>
          <dd className="font-bold tabular-nums" style={{ color: 'var(--color-text-primary)' }}>{brl(custoUnidade)}</dd>
        </dl>
      </Cartao>

      <Cartao titulo="Dados do cálculo" descricao="Altere os percentuais e veja o preço mudar.">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {([
            ['despesas', 'Despesas indiretas (%)'],
            ['impostos', 'Impostos (%)'],
            ['comissao', 'Comissão (%)'],
            ['margem', 'Margem de contribuição desejada (%)'],
          ] as const).map(([k, rotulo]) => (
            <div key={k} className="flex flex-col gap-1 justify-end">
              <label htmlFor={`pc-${k}`} className={labelCls} style={labelSty}>{rotulo}</label>
              <input id={`pc-${k}`} type="text" inputMode="decimal" value={e[k]} onChange={(ev) => set({ [k]: ev.target.value })} placeholder="0" className={fieldCls} style={fieldSty} />
            </div>
          ))}
        </div>
      </Cartao>

      <Cartao titulo="Resultado">
        {bloqueado ? (
          <p role="alert" className="text-sm rounded-xl px-4 py-3" style={{ backgroundColor: '#FEE2E2', color: '#B91C1C' }}>
            Os percentuais somam {pct(soma)}. A soma precisa ficar abaixo de 100%: reduza despesas, impostos, comissão ou margem.
          </p>
        ) : (
          <>
            <div className="-mt-2">
              <p className="text-3xl font-extrabold tabular-nums" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>{brl(preco)}</p>
              <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
                Preço sugerido. {precoAtual > 0 ? `Hoje o cadastro usa ${brl(precoAtual)}.` : 'O item ainda não tem preço de venda no cadastro.'}
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-2">
                {precoAtual <= 0 ? (
                  <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold" style={{ backgroundColor: '#FEF3C7', color: '#B45309' }}>Item sem preço de venda no cadastro</span>
                ) : cobre ? (
                  <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold" style={{ backgroundColor: '#DCFCE7', color: '#15803D' }}>Preço atual cobre a margem</span>
                ) : (
                  <>
                    <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold" style={{ backgroundColor: '#FEE2E2', color: '#B91C1C' }}>Preço atual não cobre a margem</span>
                    {margemAtual !== null && (
                      <span className="text-xs" style={{ color: '#B91C1C' }}>
                        Com {brl(precoAtual)} a margem de contribuição fica em {pct(parseFloat(margemAtual.toFixed(1)))}{margemAtual < 0 ? ': o item dá prejuízo.' : '.'}
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className={TABLE_WRAPPER_CLASS}>
              <table className="w-full text-sm">
                <tbody>
                  {parcelas.map(([k, v]) => (
                    <tr key={k} className={ROW_CLASS} style={ROW_STYLE}>
                      <td className="px-[14px] py-2.5" style={{ color: 'var(--color-text-secondary)' }}>{k}</td>
                      <td className="px-[14px] py-2.5 text-right tabular-nums">{brl(v)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" onClick={aplicarPreco} loading={salvando === 'preco'} disabled={bloqueado || !(preco > 0) || salvando !== null}>Aplicar preço ao cadastro</Button>
          <Button type="button" variant="secondary" onClick={salvarCusto} loading={salvando === 'custo'} disabled={salvando !== null}>Salvar custo no cadastro</Button>
          {alterado && <span className="text-xs" style={{ color: '#B45309' }}>Há mudanças não salvas. Os dois botões gravam a receita e os percentuais.</span>}
        </div>
      </Cartao>
    </>
  )
}
