'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { AddButton } from '@/components/ui/add-button'
import { ActionMenu } from '@/components/ui/action-menu'
import { Tabs } from '@/components/ui/form-steps'
import { FilterResult, FilterSelect, SearchField } from '@/components/ui/filter-select'
import { TABLE_HEAD_STYLE, TABLE_WRAPPER_CLASS, TH_CLASS, ROW_CLASS, ROW_STYLE } from '@/components/ui/table-styles'
import type { Movimento, ProdutoComEstoque } from '../queries'

function formatDateTime(iso: string) {
  const d = new Date(iso)
  return `${d.toLocaleDateString('pt-BR')} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
}

const ORIGEM_LABEL: Record<Movimento['origem'], string> = {
  pedido_compra: 'Pedido de compra',
  pedido_venda: 'Pedido de venda',
  ajuste: 'Acerto manual',
}

const FILTRO_SALDO = [
  { value: 'todos', label: 'Todos os saldos' },
  { value: 'baixo', label: 'Estoque baixo' },
]

type Coluna = 'nome' | 'saldo' | 'marca'

const baixo = (p: ProdutoComEstoque) => p.estoque_minimo > 0 && p.estoque_atual <= p.estoque_minimo

function Vazio({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm" style={{ borderColor: 'var(--color-card-border)', color: 'var(--color-text-muted)' }}>{children}</p>
  )
}

interface Props {
  produtos: ProdutoComEstoque[]
  movimentos: Movimento[]
}

// Estoque (protótipo): abas Saldos e Movimentações em tabela; "Novo acerto" abre uma página.
// A linha do saldo abre a página do produto no modo estoque (voltar para Estoque).
export function EstoqueClient({ produtos, movimentos }: Props) {
  const router = useRouter()
  const [aba, setAba] = useState(0)
  const [busca, setBusca] = useState('')
  const [filtroSaldo, setFiltroSaldo] = useState('todos')
  const [ordem, setOrdem] = useState<{ col: Coluna; asc: boolean }>({ col: 'nome', asc: true })

  const q = busca.trim().toLowerCase()
  const filtrados = produtos
    .filter((p) => filtroSaldo === 'todos' || baixo(p))
    .filter((p) => !q || p.nome.toLowerCase().includes(q) || (p.sku ?? '').toLowerCase().includes(q))
  const chave = (p: ProdutoComEstoque): string | number => ordem.col === 'nome' ? p.nome.toLowerCase() : ordem.col === 'saldo' ? p.estoque_atual : (p.marca ?? '').toLowerCase()
  const visiveis = [...filtrados].sort((a, b) => {
    const A = chave(a), B = chave(b)
    return (A > B ? 1 : A < B ? -1 : 0) * (ordem.asc ? 1 : -1)
  })

  function ordenar(col: Coluna) {
    setOrdem((o) => ({ col, asc: o.col === col ? !o.asc : true }))
  }

  const abrir = (id: string) => router.push(`/operacional/produtos/${id}?de=estoque`)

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

  const filtrando = !!busca || filtroSaldo !== 'todos'

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Estoque</h1>
        <Breadcrumb />
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="-mb-2">
          <Tabs labels={['Saldos', 'Movimentações']} step={aba} onSelect={setAba} />
        </div>
        <div className="mb-3">
          <AddButton onClick={() => router.push('/operacional/estoque/acerto')} label="Novo acerto" />
        </div>
      </div>

      {aba === 0 && (
        <div className="app-card p-5 flex flex-col gap-4">
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
            {produtos.length} {produtos.length === 1 ? 'produto' : 'produtos'} com controle de estoque
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <SearchField value={busca} onChange={setBusca} placeholder="Pesquisar por nome ou SKU..." />
            <FilterSelect value={filtroSaldo} onChange={setFiltroSaldo} label="Filtrar por saldo" options={FILTRO_SALDO} />
            {filtrando && <FilterResult total={visiveis.length} onClear={() => { setBusca(''); setFiltroSaldo('todos') }} />}
          </div>

          {visiveis.length === 0 ? (
            <Vazio>{produtos.length === 0 ? 'Nenhum produto com controle de estoque ativo ainda.' : 'Nenhum item encontrado.'}</Vazio>
          ) : (
            <div className={TABLE_WRAPPER_CLASS}>
              <table className="w-full text-sm">
                <thead style={TABLE_HEAD_STYLE}>
                  <tr>
                    <Th col="nome">Item</Th>
                    <Th col="saldo" direita>Saldo</Th>
                    <Th col="marca">Marca</Th>
                    <th className={TH_CLASS}><span className="sr-only">Ações</span></th>
                  </tr>
                </thead>
                <tbody>
                  {visiveis.map((p) => {
                    const critico = baixo(p)
                    return (
                      <tr key={p.id} className={`${ROW_CLASS} cursor-pointer`} style={ROW_STYLE} onClick={() => abrir(p.id)}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3 min-w-[220px]">
                            {p.foto_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={p.foto_url} alt="" className="w-9 h-9 rounded-lg object-cover shrink-0" />
                            ) : (
                              <span className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 text-xs font-bold" style={{ backgroundColor: 'var(--color-brand-light)', color: 'var(--color-brand)' }} aria-hidden="true">
                                {(p.nome.trim()[0] ?? '?').toUpperCase()}
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="font-semibold truncate" style={{ color: 'var(--color-text-primary)' }}>{p.nome}</p>
                              {p.sku && <p className="text-xs truncate" style={{ color: 'var(--color-text-muted)' }}>SKU {p.sku}</p>}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <b className="tabular-nums" style={{ color: critico ? '#B91C1C' : 'var(--color-text-primary)' }}
                            title={critico ? `Saldo no estoque mínimo (${p.estoque_minimo} ${p.unidade_medida}) ou abaixo` : undefined}>
                            {p.estoque_atual} {p.unidade_medida}
                          </b>
                          {critico && <span className="sr-only"> (estoque baixo)</span>}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">{p.marca || '—'}</td>
                        <td className="px-2 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <ActionMenu
                            label={`Ações de ${p.nome}`}
                            items={[
                              { icon: 'eye', label: 'Visualizar', onClick: () => abrir(p.id) },
                              { icon: 'pencil', label: 'Editar', onClick: () => router.push(`/operacional/produtos/${p.id}/editar`) },
                            ]}
                          />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Saldo em vermelho: no estoque mínimo ou abaixo.</p>
        </div>
      )}

      {aba === 1 && (
        <div className="app-card p-5 flex flex-col gap-4">
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
            {movimentos.length} {movimentos.length === 1 ? 'movimentação' : 'movimentações'} (últimas 200)
          </p>
          {movimentos.length === 0 ? (
            <Vazio>Nenhuma movimentação registrada ainda.</Vazio>
          ) : (
            <div className={TABLE_WRAPPER_CLASS}>
              <table className="w-full text-sm">
                <thead style={TABLE_HEAD_STYLE}>
                  <tr>
                    <th className={TH_CLASS}>Data</th>
                    <th className={TH_CLASS}>Item</th>
                    <th className={TH_CLASS}>Tipo</th>
                    <th className={`${TH_CLASS} text-right`}>Qtd.</th>
                    <th className={TH_CLASS}>Observação</th>
                    <th className={TH_CLASS}>Responsável</th>
                  </tr>
                </thead>
                <tbody>
                  {movimentos.map((m) => {
                    const entrada = m.tipo === 'entrada'
                    return (
                      <tr key={m.id} className={ROW_CLASS} style={ROW_STYLE}>
                        <td className="px-4 py-3 whitespace-nowrap">{formatDateTime(m.created_at)}</td>
                        <td className="px-4 py-3">{m.produto?.nome ?? 'Produto removido'}</td>
                        <td className="px-4 py-3 whitespace-nowrap">{ORIGEM_LABEL[m.origem]}{m.origem === 'ajuste' ? (entrada ? ' (entrada)' : ' (saída)') : ''}</td>
                        <td className="px-4 py-3 text-right whitespace-nowrap font-semibold tabular-nums" style={{ color: entrada ? '#15803D' : '#B91C1C' }}>
                          {entrada ? '+' : '−'}{m.quantidade}{m.produto?.unidade_medida ? ` ${m.produto.unidade_medida}` : ''}
                        </td>
                        <td className="px-4 py-3">{m.motivo || '—'}</td>
                        <td className="px-4 py-3 whitespace-nowrap">{m.responsavel || '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </>
  )
}
