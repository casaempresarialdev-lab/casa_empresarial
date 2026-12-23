'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Icon } from '@/components/ui/icon'
import { Modal } from '@/components/ui/modal'
import { toast } from '@/lib/toast'
import { deleteTransactionAction, markAsPaidAction, markAsPendingAction } from '../../actions'
import type { TransactionRow } from '../../queries'
import type { Category } from '../../../categorias/queries'
import type { Contact } from '../../../../operacional/contatos/queries'
import type { BankAccount, CreditCard } from '../../../contas-cartoes/queries'
import type { CostCenter } from '../../../centro-de-custo/queries'
import { ModalLancamento } from '../../components/modal-lancamento'

function formatCurrency(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatData(dateStr: string | null) {
  if (!dateStr) return '—'
  const [y, m, d] = dateStr.split('-')
  return `${d}/${m}/${y}`
}

const STATUS_LABEL: Record<TransactionRow['status'], { texto: string; fundo: string; cor: string }> = {
  pendente: { texto: 'Previsto', fundo: '#FEF3C7', cor: '#B45309' },
  pago: { texto: 'Realizado', fundo: '#DCFCE7', cor: '#15803D' },
  conciliado: { texto: 'Realizado', fundo: '#DCFCE7', cor: '#15803D' },
  cancelado: { texto: 'Cancelado', fundo: '#FEE2E2', cor: '#B91C1C' },
}

const RECORRENCIA_LABEL: Record<string, string> = {
  semanal: 'Semanal', quinzenal: 'Quinzenal', mensal: 'Mensal',
  bimestral: 'Bimestral', trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual',
}

function sectionTitleStyle(): React.CSSProperties {
  return { color: 'var(--color-primary-darker)', fontSize: '0.8rem', fontWeight: 600, marginBottom: 12, paddingBottom: 6, borderBottom: '1px solid var(--color-bg-surface)' }
}
function fieldLabelStyle(): React.CSSProperties {
  return { color: 'var(--color-text-muted)', fontSize: '0.7rem', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 2, display: 'block' }
}
function fieldValueStyle(): React.CSSProperties {
  return { color: 'var(--color-text-primary)', fontSize: '0.875rem', fontWeight: 500 }
}

interface Props {
  transaction: TransactionRow
  companyId: string
  categories: Category[]
  contacts: Contact[]
  bankAccounts: BankAccount[]
  creditCards: CreditCard[]
  costCenters: CostCenter[]
}

export function ViewLancamento({ transaction: tx, companyId, categories, contacts, bankAccounts, creditCards, costCenters }: Props) {
  const router = useRouter()
  const [modalOpen, setModalOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [excluirSerie, setExcluirSerie] = useState(false)
  const [excluirUnico, setExcluirUnico] = useState(false)

  const isRec = tx.tipo === 'recebimento'
  const selo = STATUS_LABEL[tx.status]
  const conta = tx.conta?.banco ?? tx.cartao?.nome ?? null

  function voltar() {
    router.push('/financeiro/fluxo-de-caixa')
  }

  function handleDelete() {
    if (tx.recorrente) setExcluirSerie(true)
    else setExcluirUnico(true)
  }

  async function confirmarExclusaoUnica() {
    setBusy(true)
    const r = await toast.promise(deleteTransactionAction(tx.id, 'single'), {
      loading: 'Excluindo…', success: 'Lançamento excluído.', error: 'Não foi possível excluir o lançamento.',
    })
    setBusy(false)
    setExcluirUnico(false)
    if (!('error' in r)) voltar()
  }

  async function confirmarExclusaoSerie(mode: 'single' | 'following' | 'all') {
    setBusy(true)
    setExcluirSerie(false)
    const r = await toast.promise(deleteTransactionAction(tx.id, mode), {
      loading: 'Excluindo…',
      success: mode === 'all' ? 'Série excluída.' : mode === 'following' ? 'Lançamentos excluídos.' : 'Lançamento excluído.',
      error: 'Não foi possível excluir.',
    })
    setBusy(false)
    if (!('error' in r)) voltar()
  }

  async function handleTogglePaid() {
    setBusy(true)
    const acao = tx.status === 'pendente' ? markAsPaidAction(tx.id) : markAsPendingAction(tx.id)
    const r = await toast.promise(acao, {
      loading: 'Atualizando…',
      success: tx.status === 'pendente' ? 'Lançamento marcado como pago.' : 'Pagamento desfeito.',
      error: 'Não foi possível atualizar o lançamento.',
    })
    setBusy(false)
    if (!('error' in r)) router.refresh()
  }

  return (
    <div>
      {/* Cabeçalho */}
      <div className="flex items-center gap-3 mb-6 flex-wrap">
        <button
          onClick={voltar}
          className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
          style={{ color: 'var(--color-text-muted)' }}
          aria-label="Voltar"
        >
          <Icon name="chevron-left" size={18} />
        </button>
        <div className="flex-1 min-w-0 flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-3xl font-extrabold animate-enter truncate" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>
            {tx.descricao}
          </h1>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium" style={{ backgroundColor: selo.fundo, color: selo.cor }}>
            {selo.texto}
          </span>
          <div className="ml-auto flex items-center gap-2">
            {tx.status !== 'cancelado' && (
              <Button type="button" variant="secondary" size="sm" loading={busy} onClick={handleTogglePaid}>
                {tx.status === 'pendente' ? 'Marcar como pago' : 'Desfazer pagamento'}
              </Button>
            )}
            <Button type="button" variant="secondary" size="sm" onClick={() => setModalOpen(true)}>Editar</Button>
            <Button type="button" variant="danger" size="sm" loading={busy} onClick={handleDelete}>Excluir</Button>
          </div>
          <Breadcrumb current={tx.descricao} />
        </div>
      </div>

      <div className="space-y-4">
        <div className="app-card p-6">
          <p style={sectionTitleStyle()}>Dados do Lançamento</p>
          <div className="grid grid-cols-2 gap-x-6 gap-y-4">
            <div>
              <span style={fieldLabelStyle()}>Tipo</span>
              <span style={fieldValueStyle()}>{isRec ? 'Recebimento' : 'Pagamento'}</span>
            </div>
            <div>
              <span style={fieldLabelStyle()}>Valor</span>
              <span style={{ ...fieldValueStyle(), color: isRec ? '#15803D' : '#B91C1C' }}>{isRec ? '+ ' : '− '}{formatCurrency(tx.valor)}</span>
            </div>
            <div>
              <span style={fieldLabelStyle()}>Categoria</span>
              <span style={fieldValueStyle()}>{tx.categoria ? `${tx.categoria.icone ?? ''} ${tx.categoria.nome}` : '—'}</span>
            </div>
            <div>
              <span style={fieldLabelStyle()}>{isRec ? 'Cliente' : 'Fornecedor'}</span>
              <span style={fieldValueStyle()}>{tx.contato?.nome ?? '—'}</span>
            </div>
            <div>
              <span style={fieldLabelStyle()}>Conta / Cartão</span>
              <span style={fieldValueStyle()}>{conta ?? '—'}</span>
            </div>
            {tx.detalhes && (
              <div className="col-span-2">
                <span style={fieldLabelStyle()}>Observação</span>
                <p className="text-sm mt-0.5" style={{ color: 'var(--color-text-secondary)' }}>{tx.detalhes}</p>
              </div>
            )}
          </div>
        </div>

        <div className="app-card p-6">
          <p style={sectionTitleStyle()}>Datas</p>
          <div className="grid grid-cols-2 gap-x-6 gap-y-4">
            <div>
              <span style={fieldLabelStyle()}>Competência</span>
              <span style={fieldValueStyle()}>{formatData(tx.data_competencia)}</span>
            </div>
            <div>
              <span style={fieldLabelStyle()}>Vencimento</span>
              <span style={fieldValueStyle()}>{formatData(tx.data_vencimento)}</span>
            </div>
            <div>
              <span style={fieldLabelStyle()}>Pagamento</span>
              <span style={fieldValueStyle()}>{formatData(tx.data_pagamento)}</span>
            </div>
          </div>
        </div>

        {tx.recorrente && (
          <div className="app-card p-6">
            <p style={sectionTitleStyle()}>Recorrência</p>
            <div className="grid grid-cols-2 gap-x-6 gap-y-4">
              <div>
                <span style={fieldLabelStyle()}>Frequência</span>
                <span style={fieldValueStyle()}>{tx.recorrencia_tipo ? RECORRENCIA_LABEL[tx.recorrencia_tipo] ?? tx.recorrencia_tipo : '—'}</span>
              </div>
              <div>
                <span style={fieldLabelStyle()}>Parcela</span>
                <span style={fieldValueStyle()}>{tx.parcela_numero && tx.parcela_total ? `${tx.parcela_numero}/${tx.parcela_total}` : '∞'}</span>
              </div>
            </div>
          </div>
        )}

        {tx.rateios.length > 0 && (
          <div className="app-card p-6">
            <p style={sectionTitleStyle()}>Rateio entre Frentes de Trabalho</p>
            <div className="flex flex-col gap-2">
              {tx.rateios.map((r) => (
                <div key={r.cost_center_id} className="flex items-center justify-between text-sm">
                  <span style={{ color: 'var(--color-text-secondary)' }}>{r.nome}</span>
                  <span className="font-medium" style={{ color: 'var(--color-text-primary)' }}>{r.percentual}%</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <ModalLancamento
        open={modalOpen} onClose={() => setModalOpen(false)} companyId={companyId} transaction={tx} defaultTipo={tx.tipo}
        categories={categories} contacts={contacts} bankAccounts={bankAccounts} creditCards={creditCards} costCenters={costCenters}
      />

      <DeleteSerieDialog open={excluirSerie} onClose={() => setExcluirSerie(false)} onConfirm={confirmarExclusaoSerie} loading={busy} />

      <ConfirmDialog
        open={excluirUnico}
        onClose={() => { if (!busy) setExcluirUnico(false) }}
        onConfirm={confirmarExclusaoUnica}
        loading={busy}
        title="Excluir lançamento"
        confirmLabel="Excluir"
        message={<p>Excluir <strong>{tx.descricao}</strong>?</p>}
      />
    </div>
  )
}

// Confirmação de exclusão de lançamento recorrente — pergunta o alcance antes de excluir
function DeleteSerieDialog({ open, onClose, onConfirm, loading }: {
  open: boolean; onClose: () => void; onConfirm: (mode: 'single' | 'following' | 'all') => void; loading: boolean
}) {
  return (
    <Modal open={open} onClose={onClose} title="Excluir lançamento recorrente" description="Este lançamento faz parte de uma série. O que deseja excluir?">
      <div className="flex flex-col gap-2">
        <Button type="button" variant="secondary" className="w-full justify-start" loading={loading} onClick={() => onConfirm('single')}>Só este lançamento</Button>
        <Button type="button" variant="secondary" className="w-full justify-start" loading={loading} onClick={() => onConfirm('following')}>Este e os seguintes</Button>
        <Button type="button" variant="danger" className="w-full justify-start" loading={loading} onClick={() => onConfirm('all')}>Toda a série</Button>
      </div>
    </Modal>
  )
}
