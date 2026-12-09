'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { SummaryCard } from '@/components/modules/dashboard/summary-card'
import { AddButton } from '@/components/ui/add-button'
import { Tabs } from '@/components/ui/form-steps'
import { ListEmpty, ListItem } from '@/components/ui/list-item'
import type { Movimento, ProdutoComEstoque } from '../queries'
import { ModalAjuste } from './modal-ajuste'

function Selo({ texto, fundo, cor }: { texto: string; fundo: string; cor: string }) {
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap" style={{ backgroundColor: fundo, color: cor }}>{texto}</span>
}

function formatBRL(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatDateTime(iso: string) {
  const d = new Date(iso)
  return `${d.toLocaleDateString('pt-BR')} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
}

const ORIGEM_LABEL: Record<Movimento['origem'], string> = {
  pedido_compra: 'Pedido de Compra',
  pedido_venda: 'Pedido de Venda',
  ajuste: 'Acerto manual',
}

interface Props {
  produtos: ProdutoComEstoque[]
  movimentos: Movimento[]
  companyId: string
}

// Estoque: saldos por produto e histórico de movimentações — não duplica o cadastro, só mostra quantidade
export function EstoqueClient({ produtos, movimentos, companyId }: Props) {
  const router = useRouter()
  const [aba, setAba] = useState(0)
  const [modalOpen, setModalOpen] = useState(false)

  const baixo = produtos.filter((p) => p.estoque_atual <= p.estoque_minimo)
  const valorTotal = produtos.reduce((s, p) => s + p.estoque_atual * (p.preco_custo ?? 0), 0)

  function abrirProduto(productId: string) {
    router.push(`/operacional/produtos?abrir=${productId}`)
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Estoque</h1>
        <Breadcrumb />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <SummaryCard icon="briefcase" title="Produtos no estoque" value={produtos.length} caption="com controle ativo" />
        <SummaryCard icon="info" title="Estoque baixo" value={baixo.length} caption="no mínimo ou abaixo" accent={baixo.length ? 'red' : undefined} delay={60} />
        <SummaryCard icon="wallet" title="Valor em estoque" value={formatBRL(valorTotal)} caption="pelo preço de custo" delay={120} />
      </div>

      <Tabs labels={['Saldos', 'Movimentações']} step={aba} onSelect={setAba} />

      {aba === 0 && (
        <div className="app-card p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
              {produtos.length} {produtos.length === 1 ? 'produto' : 'produtos'} com controle de estoque
            </p>
            <AddButton onClick={() => setModalOpen(true)} label="Novo acerto" />
          </div>

          <ul className="flex flex-col gap-3">
            {produtos.length === 0 && <ListEmpty>Nenhum produto com controle de estoque ativo ainda.</ListEmpty>}
            {produtos.map((p) => {
              const critico = p.estoque_atual <= p.estoque_minimo
              return (
                <ListItem
                  key={p.id}
                  icon="briefcase"
                  title={p.nome}
                  subtitle={p.sku ? `SKU ${p.sku}` : undefined}
                  onClick={() => abrirProduto(p.id)}
                  actionsLabel={p.nome}
                  actions={[]}
                  aside={
                    <>
                      <span className="text-sm whitespace-nowrap" style={{ color: 'var(--color-text-muted)' }}>mín. {p.estoque_minimo} {p.unidade_medida}</span>
                      <span className="text-sm font-semibold tabular-nums whitespace-nowrap" style={{ color: 'var(--color-text-primary)' }}>{p.estoque_atual} {p.unidade_medida}</span>
                      {critico && <Selo texto="Baixo" fundo="#FEE2E2" cor="#B91C1C" />}
                    </>
                  }
                />
              )
            })}
          </ul>
        </div>
      )}

      {aba === 1 && (
        <div className="app-card p-5 flex flex-col gap-4">
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
            {movimentos.length} {movimentos.length === 1 ? 'movimentação' : 'movimentações'} (últimas 200)
          </p>
          <ul className="flex flex-col gap-3">
            {movimentos.length === 0 && <ListEmpty>Nenhuma movimentação registrada ainda.</ListEmpty>}
            {movimentos.map((m) => (
              <ListItem
                key={m.id}
                icon={m.tipo === 'entrada' ? 'check' : 'alarm'}
                title={m.produto?.nome ?? 'Produto removido'}
                subtitle={[ORIGEM_LABEL[m.origem], m.motivo, formatDateTime(m.created_at)].filter(Boolean).join(' · ')}
                actionsLabel={m.produto?.nome ?? 'movimentação'}
                actions={[]}
                aside={
                  m.tipo === 'entrada'
                    ? <Selo texto={`+${m.quantidade}`} fundo="#DCFCE7" cor="#15803D" />
                    : <Selo texto={`-${m.quantidade}`} fundo="#FEE2E2" cor="#B91C1C" />
                }
              />
            ))}
          </ul>
        </div>
      )}

      <ModalAjuste open={modalOpen} onClose={() => setModalOpen(false)} companyId={companyId} produtos={produtos} />
    </>
  )
}
