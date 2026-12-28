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
import { deleteSaleOrderAction } from '../actions'
import type { SaleOrder } from '../queries'
import { FORMA_LABELS, PROXIMA, STATUS_SELO, Selo, SeloPedido, brl, daOS, dataBr, faltando, inativo, numPedido, podeCancelar, podeReativar, useAcoesPedido } from './pv-ui'

const FILTRO_STATUS = [
  { value: 'todos', label: 'Todos' },
  ...(Object.keys(STATUS_SELO) as SaleOrder['status'][]).map((s) => ({ value: s, label: STATUS_SELO[s].texto })),
]

type Coluna = 'pedido' | 'data' | 'etapa' | 'valor'

interface Props {
  orders: SaleOrder[]
}

// Pedidos de venda a clientes. Protótipo: tabela com Pedido, Data, Etapa e Valor; a linha abre a
// página do pedido. "Entregue" baixa o estoque e lança o recebimento no Fluxo de Caixa.
// Pedido gerado por Ordem de Serviço abre a própria ordem (a edição é por lá).
export function PedidosVendaClient({ orders }: Props) {
  const router = useRouter()
  const { avancar, recusar, pedirCancelamento, reativar, processando, dialogo } = useAcoesPedido()
  const [excluir, setExcluir] = useState<SaleOrder | null>(null)
  const [excluindo, setExcluindo] = useState(false)
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState('todos')
  const [ordem, setOrdem] = useState<{ col: Coluna; asc: boolean }>({ col: 'pedido', asc: false })

  const q = busca.trim().toLowerCase()
  const filtrados = orders
    .filter((o) => filtro === 'todos' || o.status === filtro)
    .filter((o) => !q || (o.cliente?.nome ?? '').toLowerCase().includes(q) || String(o.numero).includes(q))

  const chave = (o: SaleOrder): string | number =>
    ordem.col === 'pedido' ? o.numero : ordem.col === 'data' ? o.data : ordem.col === 'etapa' ? STATUS_SELO[o.status].texto : o.valor_total
  const visiveis = [...filtrados].sort((a, b) => {
    const A = chave(a), B = chave(b)
    return (A > B ? 1 : A < B ? -1 : 0) * (ordem.asc ? 1 : -1)
  })

  function ordenar(col: Coluna) {
    setOrdem((o) => ({ col, asc: o.col === col ? !o.asc : true }))
  }

  const abrir = (o: SaleOrder) => router.push(daOS(o) ? `/operacional/ordens-de-servico/${o.service_order_id}` : `/operacional/pedidos-venda/${o.id}`)

  async function confirmarExclusao() {
    if (!excluir) return
    setExcluindo(true)
    const r = await deleteSaleOrderAction(excluir.id)
    setExcluindo(false)
    const n = numPedido(excluir.numero)
    setExcluir(null)
    if ('error' in r && r.error) { toast.error(r.error); return }
    toast(`Pedido ${n} excluído.`)
    router.refresh()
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

  const filtrando = !!busca || filtro !== 'todos'

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Pedidos de Venda</h1>
        <Breadcrumb />
      </div>

      <div className="app-card p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
            {orders.length} {orders.length === 1 ? 'pedido' : 'pedidos'}
          </p>
          <AddButton onClick={() => router.push('/operacional/pedidos-venda/novo')} label="Novo pedido" />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SearchField value={busca} onChange={setBusca} placeholder="Pesquisar por cliente ou número..." />
          <FilterSelect value={filtro} onChange={setFiltro} label="Filtrar por etapa" options={FILTRO_STATUS} />
          {filtrando && (
            <FilterResult total={visiveis.length} onClear={() => { setBusca(''); setFiltro('todos') }} />
          )}
        </div>

        {visiveis.length === 0 ? (
          <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm" style={{ borderColor: 'var(--color-card-border)', color: 'var(--color-text-muted)' }}>
            {orders.length === 0 ? 'Crie o primeiro pedido de venda.' : 'Nenhum pedido encontrado.'}
          </p>
        ) : (
          <div className={TABLE_WRAPPER_CLASS}>
            <table className="w-full text-sm">
              <thead style={TABLE_HEAD_STYLE}>
                <tr>
                  <Th col="pedido">Pedido</Th>
                  <Th col="data">Data</Th>
                  <Th col="etapa">Etapa</Th>
                  <Th col="valor" direita>Valor</Th>
                  <th className={TH_CLASS}><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((o) => {
                  const os = daOS(o)
                  const prox = PROXIMA[o.status]
                  const ocupado = processando === o.id
                  return (
                    <tr key={o.id} className={`${ROW_CLASS} cursor-pointer`} style={{ ...ROW_STYLE, opacity: inativo(o) ? 0.6 : 1 }} onClick={() => abrir(o)}>
                      <td className="px-4 py-3">
                        <div className="min-w-[220px]">
                          <p className="font-semibold truncate" style={{ color: 'var(--color-text-primary)' }}>
                            {numPedido(o.numero)} · {o.cliente?.nome ?? 'Sem cliente'}
                          </p>
                          <p className="text-xs truncate" style={{ color: 'var(--color-text-muted)' }}>
                            {[o.vendedor?.nome && `Vendedor ${o.vendedor.nome}`, o.forma_pagamento && (FORMA_LABELS[o.forma_pagamento] ?? o.forma_pagamento)].filter(Boolean).join(' · ') || 'Sem vendedor e forma de pagamento'}
                          </p>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{dataBr(o.data)}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <SeloPedido status={o.status} />
                          {os && <Selo texto="Gerado por OS" fundo="#F3F4F6" cor="#4B5563" />}
                          {faltando(o).length > 0 && <Selo texto="Incompleto" fundo="#FEF9E7" cor="#9A7D0A" />}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right font-semibold tabular-nums">{brl(o.valor_total)}</td>
                      <td className="px-2 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <ActionMenu
                          label={`Ações do pedido ${numPedido(o.numero)}`}
                          items={os ? [
                            { icon: 'briefcase', label: 'Abrir ordem de serviço', onClick: () => abrir(o) },
                          ] : [
                            { icon: 'eye', label: 'Visualizar', onClick: () => abrir(o) },
                            ...(prox ? [{ icon: 'check' as const, label: prox.rotulo, disabled: ocupado, onClick: () => avancar(o) }] : []),
                            ...(o.status === 'orcamento' ? [{ icon: 'eye-off' as const, label: 'Cliente recusou', disabled: ocupado, onClick: () => recusar(o) }] : []),
                            { icon: 'pencil', label: 'Editar', onClick: () => router.push(`/operacional/pedidos-venda/${o.id}/editar`) },
                            ...(podeCancelar(o) ? [{ icon: 'eye-off' as const, label: 'Cancelar', disabled: ocupado, onClick: () => pedirCancelamento(o) }] : []),
                            ...(podeReativar(o) ? [{ icon: 'check' as const, label: 'Reativar', disabled: ocupado, onClick: () => reativar(o) }] : []),
                            { icon: 'trash', label: 'Excluir', tone: 'danger', onClick: () => setExcluir(o) },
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
      </div>

      {dialogo}

      <ConfirmDialog
        open={!!excluir}
        onClose={() => { if (!excluindo) setExcluir(null) }}
        onConfirm={confirmarExclusao}
        loading={excluindo}
        title="Excluir pedido"
        confirmLabel="Excluir"
        message={<p>Excluir o pedido <strong>{excluir ? numPedido(excluir.numero) : ''}</strong>?</p>}
      />
    </>
  )
}
