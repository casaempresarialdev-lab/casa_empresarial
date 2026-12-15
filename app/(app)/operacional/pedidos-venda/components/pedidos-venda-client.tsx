'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { SummaryCard } from '@/components/modules/dashboard/summary-card'
import { AddButton } from '@/components/ui/add-button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { FilterResult, FilterSelect, SearchField } from '@/components/ui/filter-select'
import { ListEmpty, ListItem } from '@/components/ui/list-item'
import { toast } from '@/lib/toast'
import { deleteSaleOrderAction, updateSaleOrderStatusAction } from '../actions'
import type { SaleOrder } from '../queries'
import { ModalPedidoVenda } from './modal-pedido-venda'

const STATUS_FLOW: Record<string, string> = { orcamento: 'confirmado', confirmado: 'em_producao', em_producao: 'enviado', enviado: 'entregue' }
const STATUS_NEXT_LABEL: Record<string, string> = { orcamento: 'Confirmar', confirmado: 'Em produção', em_producao: 'Enviar', enviado: 'Marcar entregue' }
const STATUS_SELO: Record<string, { texto: string; fundo: string; cor: string }> = {
  orcamento: { texto: 'Orçamento', fundo: '#F3F4F6', cor: '#6B7280' },
  confirmado: { texto: 'Confirmado', fundo: '#DBEAFE', cor: '#1D4ED8' },
  em_producao: { texto: 'Em Produção', fundo: '#FEF3C7', cor: '#B45309' },
  enviado: { texto: 'Enviado', fundo: '#F3E8FF', cor: '#7E22CE' },
  entregue: { texto: 'Entregue', fundo: '#DCFCE7', cor: '#15803D' },
  recusado: { texto: 'Recusado', fundo: '#FEE2E2', cor: '#B91C1C' },
  cancelado: { texto: 'Cancelado', fundo: '#FEE2E2', cor: '#B91C1C' },
}
const FORMA_LABELS: Record<string, string> = {
  dinheiro: 'Dinheiro', pix: 'Pix', credito: 'Crédito', debito: 'Débito', boleto: 'Boleto', outro: 'Outro',
}
const FILTRO_STATUS = [
  { value: 'todos', label: 'Todos' },
  { value: 'orcamento', label: 'Orçamento' },
  { value: 'confirmado', label: 'Confirmado' },
  { value: 'em_producao', label: 'Em Produção' },
  { value: 'enviado', label: 'Enviado' },
  { value: 'entregue', label: 'Entregue' },
  { value: 'recusado', label: 'Recusado' },
  { value: 'cancelado', label: 'Cancelado' },
]

function Selo({ texto, fundo, cor }: { texto: string; fundo: string; cor: string }) {
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap" style={{ backgroundColor: fundo, color: cor }}>{texto}</span>
}
function formatBRL(val: number) {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
function formatDate(d: string | null) {
  if (!d) return '—'
  const [y, m, day] = d.split('-')
  return `${day}/${m}/${y}`
}

interface Props {
  orders: SaleOrder[]
  contacts: { id: string; nome: string; tipo: string }[]
  products: { id: string; nome: string; preco_venda: number | null; unidade_medida: string }[]
  vendedores: { id: string; nome: string }[]
  companyId: string
}

// Pedidos de venda a clientes — "Entregue" baixa o estoque e lança o recebimento no Fluxo de Caixa
export function PedidosVendaClient({ orders, contacts, products, vendedores, companyId }: Props) {
  const router = useRouter()
  const [modalOpen, setModalOpen] = useState(false)
  const [editingOrder, setEditingOrder] = useState<SaleOrder | null>(null)
  const [excluir, setExcluir] = useState<SaleOrder | null>(null)
  const [excluindo, setExcluindo] = useState(false)
  const [avancandoId, setAvancandoId] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState('todos')

  const emAberto = orders.filter((o) => ['orcamento', 'confirmado', 'em_producao', 'enviado'].includes(o.status))
  const entregues = orders.filter((o) => o.status === 'entregue')
  const totalAtivos = orders.filter((o) => o.status !== 'cancelado').reduce((s, o) => s + o.valor_total, 0)

  const q = busca.trim().toLowerCase()
  const visiveis = orders
    .filter((o) => filtro === 'todos' || o.status === filtro)
    .filter((o) => !q || (o.cliente?.nome ?? '').toLowerCase().includes(q) || String(o.numero).includes(q))

  function abrirNovo() { setEditingOrder(null); setModalOpen(true) }
  function abrirEdicao(o: SaleOrder) { setEditingOrder(o); setModalOpen(true) }

  async function handleAvancar(o: SaleOrder) {
    const next = STATUS_FLOW[o.status]
    if (!next) return
    setAvancandoId(o.id)
    const r = await toast.promise(updateSaleOrderStatusAction(o.id, next), {
      loading: 'Atualizando…',
      success: next === 'entregue' ? `Pedido #${String(o.numero).padStart(3, '0')} entregue — estoque atualizado.` : `Pedido #${String(o.numero).padStart(3, '0')} atualizado.`,
      error: 'Não foi possível atualizar o pedido.',
    })
    setAvancandoId(null)
    if (!('error' in r)) router.refresh()
  }

  async function confirmarExclusao() {
    if (!excluir) return
    setExcluindo(true)
    const r = await toast.promise(deleteSaleOrderAction(excluir.id), {
      loading: 'Excluindo…',
      success: `Pedido #${String(excluir.numero).padStart(3, '0')} excluído.`,
      error: 'Não foi possível excluir o pedido.',
    })
    setExcluindo(false)
    setExcluir(null)
    if (!('error' in r)) router.refresh()
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Pedidos de Venda</h1>
        <Breadcrumb />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <SummaryCard icon="briefcase" title="Em aberto" value={emAberto.length} caption="aguardando entrega" />
        <SummaryCard icon="check" title="Entregues" value={entregues.length} caption="baixados do estoque" delay={60} />
        <SummaryCard icon="dollar" title="Total em pedidos ativos" value={formatBRL(totalAtivos)} caption="exceto cancelados" delay={120} />
      </div>

      <div className="app-card p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
            {orders.length} {orders.length === 1 ? 'pedido' : 'pedidos'}
          </p>
          <AddButton onClick={abrirNovo} label="Novo pedido" />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SearchField value={busca} onChange={setBusca} placeholder="Pesquisar por cliente ou número..." />
          <FilterSelect value={filtro} onChange={setFiltro} label="Filtrar por status" options={FILTRO_STATUS} />
          {(busca || filtro !== 'todos') && (
            <FilterResult total={visiveis.length} onClear={() => { setBusca(''); setFiltro('todos') }} />
          )}
        </div>

        <ul className="flex flex-col gap-3">
          {visiveis.length === 0 && (
            <ListEmpty>{orders.length === 0 ? 'Crie o primeiro pedido de venda.' : 'Nenhum pedido encontrado.'}</ListEmpty>
          )}
          {visiveis.map((o) => {
            const next = STATUS_FLOW[o.status]
            const isBusy = avancandoId === o.id
            const daOS = !!o.service_order_id
            const incompleto = (!o.vendedor_id || !o.forma_pagamento) && o.status !== 'cancelado' && o.status !== 'recusado'
            return (
              <ListItem
                key={o.id}
                icon="briefcase"
                title={`Pedido #${String(o.numero).padStart(3, '0')}`}
                subtitle={[
                  o.cliente?.nome ?? 'Sem cliente',
                  o.vendedor?.nome && `vendedor ${o.vendedor.nome}`,
                  formatDate(o.data),
                  o.forma_pagamento && FORMA_LABELS[o.forma_pagamento],
                ].filter(Boolean).join(' · ')}
                aside={
                  <>
                    <span className="text-sm font-semibold tabular-nums whitespace-nowrap" style={{ color: 'var(--color-text-primary)' }}>{formatBRL(o.valor_total)}</span>
                    {daOS && <Selo texto="Gerado por OS" fundo="#F3F4F6" cor="#4B5563" />}
                    {incompleto && <Selo texto="Incompleto" fundo="#FEF9E7" cor="#9A7D0A" />}
                    <Selo {...STATUS_SELO[o.status]} />
                  </>
                }
                onClick={() => router.push(daOS ? `/operacional/ordens-de-servico/${o.service_order_id}` : `/operacional/pedidos-venda/${o.id}`)}
                actionsLabel={`pedido #${o.numero}`}
                actions={daOS ? [
                  { icon: 'briefcase', label: 'Abrir ordem de serviço', onClick: () => router.push(`/operacional/ordens-de-servico/${o.service_order_id}`) },
                ] : [
                  { icon: 'eye', label: 'Visualizar', onClick: () => router.push(`/operacional/pedidos-venda/${o.id}`) },
                  ...(next ? [{ icon: 'check' as const, label: STATUS_NEXT_LABEL[o.status], disabled: isBusy, onClick: () => handleAvancar(o) }] : []),
                  { icon: 'pencil', label: 'Editar', onClick: () => abrirEdicao(o) },
                  { icon: 'trash', label: 'Excluir', tone: 'danger', onClick: () => setExcluir(o) },
                ]}
              />
            )
          })}
        </ul>
      </div>

      <ModalPedidoVenda open={modalOpen} onClose={() => setModalOpen(false)} companyId={companyId} order={editingOrder} contacts={contacts} products={products} vendedores={vendedores} />

      <ConfirmDialog
        open={!!excluir}
        onClose={() => { if (!excluindo) setExcluir(null) }}
        onConfirm={confirmarExclusao}
        loading={excluindo}
        title="Excluir pedido"
        confirmLabel="Excluir"
        message={<p>Excluir o pedido <strong>#{excluir ? String(excluir.numero).padStart(3, '0') : ''}</strong>?</p>}
      />
    </>
  )
}
