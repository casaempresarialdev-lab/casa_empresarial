'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { aprovarPagamentoAction, recusarPagamentoAction } from '../actions'
import type { Pagamento } from '../queries'

function formatBRL(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
function formatDate(d: string) {
  const [y, m, day] = d.slice(0, 10).split('-')
  return `${day}/${m}/${y}`
}

const sectionTitle = { color: 'var(--color-primary-darker)', fontSize: '0.8rem', fontWeight: 600, marginBottom: 10, paddingBottom: 6, borderBottom: '1px solid var(--color-bg-surface)' }
const fieldLabel = { color: 'var(--color-text-muted)', fontSize: '0.7rem', fontWeight: 500, textTransform: 'uppercase' as const, letterSpacing: '0.04em', marginBottom: 2, display: 'block' as const }
const fieldValue = { color: 'var(--color-text-primary)', fontSize: '0.875rem', fontWeight: 500 }

interface Props {
  pagamento: Pagamento | null
  onClose: () => void
}

export function ModalAprovacao({ pagamento, onClose }: Props) {
  const router = useRouter()
  const [recusando, setRecusando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setRecusando(false)
    setMotivo('')
    setError('')
  }, [pagamento])

  if (!pagamento) return null
  const p = pagamento

  const bloqueios = [
    !p.fornecedor_id && 'sem fornecedor',
    p.itens.length === 0 && 'sem itens',
    p.valor_total <= 0 && 'valor zerado',
  ].filter(Boolean) as string[]
  const podeAprovar = bloqueios.length === 0

  async function handleAprovar() {
    setLoading(true); setError('')
    const r = await aprovarPagamentoAction(p.id)
    setLoading(false)
    if ('error' in r) { setError(r.error ?? 'Erro ao aprovar.'); return }
    router.refresh()
    onClose()
  }

  async function handleRecusar(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true); setError('')
    const r = await recusarPagamentoAction(p.id, motivo)
    setLoading(false)
    if ('error' in r) { setError(r.error ?? 'Erro ao recusar.'); return }
    router.refresh()
    onClose()
  }

  return (
    <Modal open={!!pagamento} onClose={onClose} title={`Pedido #${String(p.numero).padStart(3, '0')}`} className="sm:max-w-xl">
      <div className="space-y-5">
        <div>
          <p style={sectionTitle}>Fornecedor</p>
          <div className="grid grid-cols-2 gap-x-6 gap-y-3">
            <div><span style={fieldLabel}>Nome</span><span style={fieldValue}>{p.fornecedor?.nome ?? '—'}</span></div>
            <div><span style={fieldLabel}>CPF/CNPJ</span><span style={fieldValue}>{p.fornecedor?.cpf_cnpj ?? '—'}</span></div>
            <div><span style={fieldLabel}>Telefone</span><span style={fieldValue}>{p.fornecedor?.telefone ?? '—'}</span></div>
            <div><span style={fieldLabel}>E-mail</span><span style={fieldValue}>{p.fornecedor?.email ?? '—'}</span></div>
          </div>
        </div>

        <div>
          <p style={sectionTitle}>Solicitação</p>
          <div className="grid grid-cols-2 gap-x-6 gap-y-3">
            <div><span style={fieldLabel}>Solicitado por</span><span style={fieldValue}>{p.solicitante?.name ?? '—'}</span></div>
            <div><span style={fieldLabel}>Data</span><span style={fieldValue}>{formatDate(p.data)}</span></div>
            {p.observacao && (
              <div className="col-span-2"><span style={fieldLabel}>Observações</span><p className="text-sm mt-0.5" style={{ color: 'var(--color-text-secondary)' }}>{p.observacao}</p></div>
            )}
          </div>
        </div>

        <div>
          <p style={sectionTitle}>Itens do pedido</p>
          {p.itens.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Nenhum item.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--color-bg-surface)' }}>
                  <th className="text-left pb-2 font-medium" style={{ color: 'var(--color-text-secondary)' }}>Item</th>
                  <th className="text-right pb-2 font-medium" style={{ color: 'var(--color-text-secondary)' }}>Qtd</th>
                  <th className="text-right pb-2 font-medium" style={{ color: 'var(--color-text-secondary)' }}>Preço unit.</th>
                  <th className="text-right pb-2 font-medium" style={{ color: 'var(--color-text-secondary)' }}>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {p.itens.map((item, idx) => (
                  <tr key={idx} className="border-b" style={{ borderColor: 'var(--color-bg-surface)' }}>
                    <td className="py-2" style={{ color: 'var(--color-text-primary)' }}>{item.nome}</td>
                    <td className="py-2 text-right" style={{ color: 'var(--color-text-secondary)' }}>{item.qtd}</td>
                    <td className="py-2 text-right" style={{ color: 'var(--color-text-secondary)' }}>{formatBRL(item.preco_unitario)}</td>
                    <td className="py-2 text-right font-medium" style={{ color: 'var(--color-text-primary)' }}>{formatBRL(item.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="flex justify-end pt-2 mt-1 border-t" style={{ borderColor: 'var(--color-bg-surface)' }}>
            <span className="font-bold text-base" style={{ color: 'var(--color-text-primary)' }}>Total: {formatBRL(p.valor_total)}</span>
          </div>
        </div>

        {p.status === 'aguardando_aprovacao' ? (
          <div>
            <p style={sectionTitle}>Aprovação do pagamento</p>
            {!podeAprovar && (
              <p className="text-sm p-3 rounded-lg mb-3" style={{ backgroundColor: '#FEF3C7', color: '#B45309' }}>
                Não é possível aprovar: {bloqueios.join(', ')}.
              </p>
            )}
            {!recusando ? (
              <div className="flex gap-3">
                <Button type="button" variant="ghost" className="flex-1" onClick={() => setRecusando(true)}>Recusar</Button>
                <Button type="button" className="flex-1" disabled={!podeAprovar} loading={loading} onClick={handleAprovar}>Aprovar pagamento</Button>
              </div>
            ) : (
              <form onSubmit={handleRecusar} className="space-y-3">
                <div>
                  <label style={fieldLabel}>Motivo da recusa *</label>
                  <textarea
                    value={motivo}
                    onChange={(e) => setMotivo(e.target.value)}
                    rows={2}
                    required
                    className="w-full px-3 py-2 rounded-lg border text-sm resize-none"
                    style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
                  />
                </div>
                <div className="flex gap-3">
                  <Button type="button" variant="ghost" className="flex-1" onClick={() => setRecusando(false)}>Cancelar</Button>
                  <Button type="submit" className="flex-1" loading={loading}>Confirmar recusa</Button>
                </div>
              </form>
            )}
          </div>
        ) : (
          <div className="p-3 rounded-lg text-sm" style={{ backgroundColor: 'var(--color-bg-surface)', color: 'var(--color-text-secondary)' }}>
            {p.status === 'recusado' && <>Recusado por <strong>{p.decisor?.name ?? '—'}</strong>{p.decidido_em && ` em ${formatDate(p.decidido_em)}`}{p.motivo_recusa && `: ${p.motivo_recusa}`}</>}
            {p.status === 'aprovado' && <>Aprovado por <strong>{p.decisor?.name ?? '—'}</strong>{p.decidido_em && ` em ${formatDate(p.decidido_em)}`}. Aguardando recebimento em Operacional → Pedidos de Compra.</>}
            {p.status === 'recebido' && <>Aprovado por <strong>{p.decisor?.name ?? '—'}</strong> e já recebido.</>}
            {p.status === 'cancelado' && <>Pedido cancelado.</>}
          </div>
        )}

        {error && <p className="text-sm p-3 rounded-lg bg-red-50" style={{ color: 'var(--color-error)' }}>{error}</p>}

        <div className="flex justify-end">
          <Button type="button" variant="ghost" onClick={onClose}>Fechar</Button>
        </div>
      </div>
    </Modal>
  )
}
