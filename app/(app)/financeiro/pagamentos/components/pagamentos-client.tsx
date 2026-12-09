'use client'

import { useState } from 'react'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { SummaryCard } from '@/components/modules/dashboard/summary-card'
import { FilterResult, FilterSelect, SearchField } from '@/components/ui/filter-select'
import { ListEmpty, ListItem } from '@/components/ui/list-item'
import type { Pagamento } from '../queries'
import { ModalAprovacao } from './modal-aprovacao'

function Selo({ texto, fundo, cor }: { texto: string; fundo: string; cor: string }) {
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap" style={{ backgroundColor: fundo, color: cor }}>{texto}</span>
}

const STATUS_SELO: Record<string, { texto: string; fundo: string; cor: string }> = {
  aguardando_aprovacao: { texto: 'Aguardando aprovação', fundo: '#FEF3C7', cor: '#B45309' },
  aprovado: { texto: 'Aprovado', fundo: '#DBEAFE', cor: '#1D4ED8' },
  recusado: { texto: 'Recusado', fundo: '#FEE2E2', cor: '#B91C1C' },
  recebido: { texto: 'Recebido', fundo: '#DCFCE7', cor: '#15803D' },
  cancelado: { texto: 'Cancelado', fundo: '#F3F4F6', cor: '#6B7280' },
}

const FILTRO_STATUS = [
  { value: 'todos', label: 'Todos' },
  { value: 'aguardando_aprovacao', label: 'Aguardando aprovação' },
  { value: 'aprovado', label: 'Aprovado' },
  { value: 'recusado', label: 'Recusado' },
  { value: 'recebido', label: 'Recebido' },
  { value: 'cancelado', label: 'Cancelado' },
]

function formatBRL(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
function formatDate(d: string) {
  const [y, m, day] = d.slice(0, 10).split('-')
  return `${day}/${m}/${y}`
}

interface Props {
  pagamentos: Pagamento[]
}

// Aprovação do pagamento dos Pedidos de Compra do Operacional, antes do recebimento
export function PagamentosClient({ pagamentos }: Props) {
  const [selecionado, setSelecionado] = useState<Pagamento | null>(null)
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState('aguardando_aprovacao')

  const aguardando = pagamentos.filter((p) => p.status === 'aguardando_aprovacao')
  const aprovados = pagamentos.filter((p) => p.status === 'aprovado' || p.status === 'recebido')
  const valorAguardando = aguardando.reduce((s, p) => s + p.valor_total, 0)

  const q = busca.trim().toLowerCase()
  const visiveis = pagamentos
    .filter((p) => filtro === 'todos' || p.status === filtro)
    .filter((p) => !q || (p.fornecedor?.nome ?? '').toLowerCase().includes(q) || (p.solicitante?.name ?? '').toLowerCase().includes(q) || String(p.numero).includes(q))
    .sort((a, b) => {
      if (a.status === 'aguardando_aprovacao' && b.status !== 'aguardando_aprovacao') return -1
      if (b.status === 'aguardando_aprovacao' && a.status !== 'aguardando_aprovacao') return 1
      return b.created_at.localeCompare(a.created_at)
    })

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Pagamentos</h1>
        <Breadcrumb />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <SummaryCard icon="alarm" title="Aguardando aprovação" value={aguardando.length} caption="pedidos de compra" accent={aguardando.length ? 'yellow' : undefined} />
        <SummaryCard icon="check" title="Aprovados" value={aprovados.length} caption="liberados pro financeiro" delay={60} />
        <SummaryCard icon="dollar" title="Valor aguardando" value={formatBRL(valorAguardando)} caption="sem decisão ainda" delay={120} />
      </div>

      <div className="app-card p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <SearchField value={busca} onChange={setBusca} placeholder="Pesquisar por pedido, fornecedor ou solicitante..." />
          <FilterSelect value={filtro} onChange={setFiltro} label="Filtrar por status" options={FILTRO_STATUS} />
          {(busca || filtro !== 'todos') && (
            <FilterResult total={visiveis.length} onClear={() => { setBusca(''); setFiltro('todos') }} />
          )}
        </div>

        <ul className="flex flex-col gap-3">
          {visiveis.length === 0 && <ListEmpty>Nenhum pedido de compra encontrado.</ListEmpty>}
          {visiveis.map((p) => (
            <ListItem
              key={p.id}
              icon="briefcase"
              title={`Pedido #${String(p.numero).padStart(3, '0')}`}
              subtitle={[p.fornecedor?.nome ?? 'Sem fornecedor', p.solicitante?.name && `pedido por ${p.solicitante.name}`, formatDate(p.data)].filter(Boolean).join(' · ')}
              onClick={() => setSelecionado(p)}
              actionsLabel={`pedido #${p.numero}`}
              actions={[]}
              aside={
                <>
                  <span className="text-sm font-semibold tabular-nums whitespace-nowrap" style={{ color: 'var(--color-text-primary)' }}>{formatBRL(p.valor_total)}</span>
                  <Selo {...STATUS_SELO[p.status]} />
                </>
              }
            />
          ))}
        </ul>
      </div>

      <ModalAprovacao pagamento={selecionado} onClose={() => setSelecionado(null)} />
    </>
  )
}
