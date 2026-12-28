'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { AddButton } from '@/components/ui/add-button'
import { ActionMenu } from '@/components/ui/action-menu'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { FilterResult, FilterSelect, SearchField } from '@/components/ui/filter-select'
import { TABLE_HEAD_STYLE, TABLE_WRAPPER_CLASS, TH_CLASS, ROW_CLASS, ROW_STYLE } from '@/components/ui/table-styles'
import { toast } from '@/lib/toast'
import { deleteProductAction } from '../actions'
import type { Product } from '../queries'
import { SeloInativo, brl, useSituacaoProduto } from './produto-ui'

const FILTRO_TIPO = [
  { value: 'todos', label: 'Produto e Serviço' },
  { value: 'produto', label: 'Produto' },
  { value: 'servico', label: 'Serviço' },
]
const FILTRO_STATUS = [
  { value: 'todos', label: 'Ativos e Inativos' },
  { value: 'ativo', label: 'Somente ativos' },
  { value: 'inativo', label: 'Somente inativos' },
]

type Coluna = 'nome' | 'forn' | 'pv'

interface Props {
  products: Product[]
  fornecedores: { id: string; nome: string }[]
}

// Catálogo de produtos e serviços, usado nos Pedidos de Compra/Venda e na Frente de Caixa.
// Protótipo: tabela com Item, Fornecedor e Preço de venda; a linha abre a página do item.
export function ProdutosClient({ products, fornecedores }: Props) {
  const router = useRouter()
  const { pedirCancelamento, reativar, processando, dialogo } = useSituacaoProduto()
  const [excluir, setExcluir] = useState<Product | null>(null)
  const [excluindo, setExcluindo] = useState(false)
  const [busca, setBusca] = useState('')
  const [filtroTipo, setFiltroTipo] = useState('todos')
  const [filtroStatus, setFiltroStatus] = useState('todos')
  const [ordem, setOrdem] = useState<{ col: Coluna; asc: boolean }>({ col: 'nome', asc: true })

  const nomeForn = new Map(fornecedores.map((f) => [f.id, f.nome]))
  const fornecedorDe = (p: Product) => (p.tipo === 'servico' ? '—' : (p.fornecedor_principal_id && nomeForn.get(p.fornecedor_principal_id)) || 'Sem fornecedor')

  const q = busca.trim().toLowerCase()
  const filtrados = products
    .filter((p) => filtroTipo === 'todos' || p.tipo === filtroTipo)
    .filter((p) => filtroStatus === 'todos' || (filtroStatus === 'ativo' ? p.ativo : !p.ativo))
    .filter((p) => !q || p.nome.toLowerCase().includes(q) || (p.sku ?? '').toLowerCase().includes(q) || (p.categoria ?? '').toLowerCase().includes(q) || (p.codigo_barras ?? '').includes(q))

  const chave = (p: Product): string | number => ordem.col === 'nome' ? p.nome.toLowerCase() : ordem.col === 'forn' ? fornecedorDe(p).toLowerCase() : (p.preco_venda ?? 0)
  const visiveis = [...filtrados].sort((a, b) => {
    const A = chave(a), B = chave(b)
    return (A > B ? 1 : A < B ? -1 : 0) * (ordem.asc ? 1 : -1)
  })

  function ordenar(col: Coluna) {
    setOrdem((o) => ({ col, asc: o.col === col ? !o.asc : true }))
  }

  const abrir = (p: Product) => router.push(`/operacional/produtos/${p.id}`)

  async function confirmarExclusao() {
    if (!excluir) return
    setExcluindo(true)
    const r = await toast.promise(deleteProductAction(excluir.id), {
      loading: `Excluindo ${excluir.nome}…`,
      success: `${excluir.nome} excluído.`,
      error: 'Não foi possível excluir o item.',
    })
    setExcluindo(false)
    setExcluir(null)
    if (!('error' in r)) router.refresh()
  }

  function Th({ col, children, direita }: { col: Coluna; children: React.ReactNode; direita?: boolean }) {
    const ativo = ordem.col === col
    return (
      <th className={`${TH_CLASS} ${direita ? 'text-right' : ''}`} aria-sort={ativo ? (ordem.asc ? 'ascending' : 'descending') : 'none'}>
        <button type="button" onClick={() => ordenar(col)} className="inline-flex items-center gap-1 cursor-pointer hover:text-[var(--color-brand)]">
          {children}
          <span aria-hidden="true" style={{ opacity: ativo ? 1 : 0.4 }}>{ativo && !ordem.asc ? '▼' : '▲'}</span>
        </button>
      </th>
    )
  }

  const filtrando = !!busca || filtroTipo !== 'todos' || filtroStatus !== 'todos'

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Produtos e Serviços</h1>
        <Breadcrumb />
      </div>

      <div className="app-card p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
            {products.length} {products.length === 1 ? 'item cadastrado' : 'itens cadastrados'}
          </p>
          <AddButton onClick={() => router.push('/operacional/produtos/novo')} label="Novo item" />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SearchField value={busca} onChange={setBusca} placeholder="Pesquisar por nome, SKU, categoria ou cód. barras..." />
          <FilterSelect value={filtroTipo} onChange={setFiltroTipo} label="Filtrar por tipo" options={FILTRO_TIPO} />
          <FilterSelect value={filtroStatus} onChange={setFiltroStatus} label="Filtrar por situação" options={FILTRO_STATUS} />
          {filtrando && (
            <FilterResult total={visiveis.length} onClear={() => { setBusca(''); setFiltroTipo('todos'); setFiltroStatus('todos') }} />
          )}
        </div>

        {visiveis.length === 0 ? (
          <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm" style={{ borderColor: 'var(--color-card-border)', color: 'var(--color-text-muted)' }}>
            {products.length === 0 ? 'Cadastre o primeiro produto ou serviço.' : 'Nenhum item encontrado.'}
          </p>
        ) : (
          <div className={TABLE_WRAPPER_CLASS}>
            <table className="w-full text-sm">
              <thead style={TABLE_HEAD_STYLE}>
                <tr>
                  <Th col="nome">Item</Th>
                  <Th col="forn">Fornecedor</Th>
                  <Th col="pv" direita>Preço de venda</Th>
                  <th className={TH_CLASS}><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((p) => (
                  <tr key={p.id} className={`${ROW_CLASS} cursor-pointer`} style={{ ...ROW_STYLE, opacity: p.ativo ? 1 : 0.6 }} onClick={() => abrir(p)}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3 min-w-[240px]">
                        {p.foto_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.foto_url} alt="" className="w-9 h-9 rounded-lg object-cover shrink-0" />
                        ) : (
                          <span className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 text-xs font-bold" style={{ backgroundColor: 'var(--color-brand-light)', color: 'var(--color-brand)' }} aria-hidden="true">
                            {(p.nome.trim()[0] ?? '?').toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold truncate flex items-center gap-2" style={{ color: 'var(--color-text-primary)' }}>
                            <span className="truncate">{p.nome}</span>
                            {!p.ativo && <SeloInativo />}
                          </p>
                          <p className="text-xs truncate" style={{ color: 'var(--color-text-muted)' }}>
                            {[p.tipo === 'produto' ? 'Produto' : 'Serviço', p.categoria, p.sku && `SKU ${p.sku}`].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{fornecedorDe(p)}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-right font-semibold tabular-nums">{brl(p.preco_venda)}</td>
                    <td className="px-2 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <ActionMenu
                        label={`Ações de ${p.nome}`}
                        items={[
                          { icon: 'eye', label: 'Visualizar', onClick: () => abrir(p) },
                          { icon: 'pencil', label: 'Editar', onClick: () => router.push(`/operacional/produtos/${p.id}/editar`) },
                          p.ativo
                            ? { icon: 'eye-off', label: 'Cancelar', onClick: () => pedirCancelamento(p), disabled: processando === p.id }
                            : { icon: 'check', label: 'Reativar', onClick: () => reativar(p), disabled: processando === p.id },
                          { icon: 'trash', label: 'Excluir', tone: 'danger', onClick: () => setExcluir(p) },
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {dialogo}

      <ConfirmDialog
        open={!!excluir}
        onClose={() => { if (!excluindo) setExcluir(null) }}
        onConfirm={confirmarExclusao}
        loading={excluindo}
        title="Excluir item"
        confirmLabel="Excluir"
        message={<p>Excluir <strong>{excluir?.nome}</strong>? Pedidos que já usam este item não são apagados.</p>}
      />
    </>
  )
}
