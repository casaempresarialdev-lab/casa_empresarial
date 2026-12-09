'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { SummaryCard } from '@/components/modules/dashboard/summary-card'
import { AddButton } from '@/components/ui/add-button'
import { Tabs } from '@/components/ui/form-steps'
import { ListEmpty, ListItem } from '@/components/ui/list-item'
import { toast } from '@/lib/toast'
import { inativarSubscriptionItemAction, pausarSubscriptionAction, reativarSubscriptionAction, reativarSubscriptionItemAction } from '../actions'
import type { Subscription, SubscriptionItem } from '../queries'
import { ModalAssinatura } from './modal-assinatura'
import { ModalItem } from './modal-item'

function Selo({ texto, fundo, cor }: { texto: string; fundo: string; cor: string }) {
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap" style={{ backgroundColor: fundo, color: cor }}>{texto}</span>
}

function formatBRL(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

const SITUACAO_SELO: Record<Subscription['situacao'], { texto: string; fundo: string; cor: string }> = {
  ativa: { texto: 'Ativa', fundo: '#DCFCE7', cor: '#15803D' },
  pausada: { texto: 'Pausada', fundo: '#F5E6D6', cor: '#B8641F' },
  inadimplente: { texto: 'Inadimplente', fundo: '#FEE2E2', cor: '#B91C1C' },
}

interface Props {
  subscriptions: Subscription[]
  items: SubscriptionItem[]
  clientes: { id: string; nome: string }[]
  produtosServicos: { id: string; nome: string; tipo: 'produto' | 'servico'; preco_venda: number | null }[]
  companyId: string
}

// Assinaturas: cobrança mensal recorrente com identificador flexível (vaga, armário, matrícula...)
export function AssinaturasClient({ subscriptions, items, clientes, produtosServicos, companyId }: Props) {
  const router = useRouter()
  const [aba, setAba] = useState(0)
  const [modalAssinaturaOpen, setModalAssinaturaOpen] = useState(false)
  const [editandoAssinatura, setEditandoAssinatura] = useState<Subscription | null>(null)
  const [modalItemOpen, setModalItemOpen] = useState(false)
  const [editandoItem, setEditandoItem] = useState<SubscriptionItem | null>(null)
  const [alternandoId, setAlternandoId] = useState<string | null>(null)

  const ativas = subscriptions.filter((s) => s.situacao === 'ativa')
  const inadimplentes = subscriptions.filter((s) => s.situacao === 'inadimplente')
  const receitaMensal = ativas.reduce((soma, s) => soma + s.valor_mensal, 0)

  function ocupacao(itemId: string) {
    return subscriptions.filter((s) => s.subscription_item_id === itemId && s.situacao !== 'pausada').length
  }

  function abrirNovaAssinatura() { setEditandoAssinatura(null); setModalAssinaturaOpen(true) }
  function abrirEdicaoAssinatura(s: Subscription) { setEditandoAssinatura(s); setModalAssinaturaOpen(true) }
  function abrirNovoItem() { setEditandoItem(null); setModalItemOpen(true) }
  function abrirEdicaoItem(i: SubscriptionItem) { setEditandoItem(i); setModalItemOpen(true) }

  async function handlePausarReativar(s: Subscription) {
    setAlternandoId(s.id)
    const r = await toast.promise(
      s.situacao === 'pausada' ? reativarSubscriptionAction(companyId, s.id) : pausarSubscriptionAction(companyId, s.id),
      {
        loading: s.situacao === 'pausada' ? 'Reativando...' : 'Pausando...',
        success: s.situacao === 'pausada' ? 'Assinatura reativada.' : 'Assinatura pausada.',
        error: 'Não foi possível atualizar a assinatura.',
      }
    )
    setAlternandoId(null)
    if (!('error' in r)) router.refresh()
  }

  async function handleInativarReativarItem(i: SubscriptionItem) {
    setAlternandoId(i.id)
    const r = await toast.promise(
      i.ativo ? inativarSubscriptionItemAction(companyId, i.id) : reativarSubscriptionItemAction(companyId, i.id),
      {
        loading: i.ativo ? 'Inativando...' : 'Reativando...',
        success: i.ativo ? `${i.nome} inativado.` : `${i.nome} reativado.`,
        error: 'Não foi possível atualizar o item.',
      }
    )
    setAlternandoId(null)
    if (!('error' in r)) router.refresh()
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Assinaturas</h1>
        <Breadcrumb />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <SummaryCard icon="check" title="Assinaturas ativas" value={ativas.length} caption="cobrança mensal em dia" />
        <SummaryCard icon="info" title="Inadimplentes" value={inadimplentes.length} caption="precisam de atenção" accent={inadimplentes.length ? 'red' : undefined} delay={60} />
        <SummaryCard icon="wallet" title="Receita mensal recorrente" value={formatBRL(receitaMensal)} caption="soma das assinaturas ativas" delay={120} />
        <SummaryCard icon="briefcase" title="Itens de assinatura" value={items.filter((i) => i.ativo).length} caption="disponíveis para assinar" delay={180} />
      </div>

      <Tabs labels={['Assinaturas', 'Itens de assinatura']} step={aba} onSelect={setAba} />

      {aba === 0 && (
        <div className="app-card p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
              {subscriptions.length} {subscriptions.length === 1 ? 'assinatura cadastrada' : 'assinaturas cadastradas'}
            </p>
            <AddButton onClick={abrirNovaAssinatura} label="Nova assinatura" />
          </div>

          <ul className="flex flex-col gap-3">
            {subscriptions.length === 0 && <ListEmpty>Nenhuma assinatura cadastrada ainda.</ListEmpty>}
            {subscriptions.map((s) => {
              const selo = SITUACAO_SELO[s.situacao]
              return (
                <ListItem
                  key={s.id}
                  icon="wallet"
                  title={s.contato?.nome ?? 'Cliente removido'}
                  subtitle={[s.item?.nome, s.identificador, `${formatBRL(s.valor_mensal)}/mês`, `vence dia ${s.dia_vencimento}`].filter(Boolean).join(' · ')}
                  onClick={() => abrirEdicaoAssinatura(s)}
                  actionsLabel={s.contato?.nome ?? 'assinatura'}
                  actions={[
                    { icon: 'pencil', label: 'Editar', onClick: () => abrirEdicaoAssinatura(s) },
                    { icon: s.situacao === 'pausada' ? 'eye' : 'eye-off', label: s.situacao === 'pausada' ? 'Reativar' : 'Pausar', disabled: alternandoId === s.id, onClick: () => handlePausarReativar(s) },
                  ]}
                  aside={<Selo texto={selo.texto} fundo={selo.fundo} cor={selo.cor} />}
                />
              )
            })}
          </ul>
        </div>
      )}

      {aba === 1 && (
        <div className="app-card p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
              {items.length} {items.length === 1 ? 'item cadastrado' : 'itens cadastrados'}
            </p>
            <AddButton onClick={abrirNovoItem} label="Novo item" />
          </div>

          <ul className="flex flex-col gap-3">
            {items.length === 0 && <ListEmpty>Nenhum item de assinatura cadastrado ainda.</ListEmpty>}
            {items.map((i) => {
              const ocupadas = ocupacao(i.id)
              const limite = i.quantidade_unidades != null ? `${ocupadas}/${i.quantidade_unidades} ${i.unidade_label}` : `${ocupadas} ${i.unidade_label}`
              return (
                <ListItem
                  key={i.id}
                  icon="briefcase"
                  title={i.nome}
                  subtitle={[`${formatBRL(i.valor_mensal)}/mês`, `vence dia ${i.dia_vencimento}`, `ocupação: ${limite}`].join(' · ')}
                  onClick={() => abrirEdicaoItem(i)}
                  actionsLabel={i.nome}
                  actions={[
                    { icon: 'pencil', label: 'Editar', onClick: () => abrirEdicaoItem(i) },
                    { icon: i.ativo ? 'eye-off' : 'eye', label: i.ativo ? 'Inativar' : 'Reativar', disabled: alternandoId === i.id, onClick: () => handleInativarReativarItem(i) },
                  ]}
                  aside={!i.ativo ? <Selo texto="Inativo" fundo="#F1F1F1" cor="#6B7280" /> : undefined}
                />
              )
            })}
          </ul>
        </div>
      )}

      <ModalAssinatura open={modalAssinaturaOpen} onClose={() => setModalAssinaturaOpen(false)} companyId={companyId} assinatura={editandoAssinatura} clientes={clientes} items={items} />
      <ModalItem open={modalItemOpen} onClose={() => setModalItemOpen(false)} companyId={companyId} item={editandoItem} produtosServicos={produtosServicos} />
    </>
  )
}
