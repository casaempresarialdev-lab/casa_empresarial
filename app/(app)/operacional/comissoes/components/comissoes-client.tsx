'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { SummaryCard } from '@/components/modules/dashboard/summary-card'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { toast } from '@/lib/toast'
import { excluirRegraFuncionarioAction } from '../actions'
import { BASE_LABEL, type CommissionRule, type VendedorComissao } from '../types'
import { ModalRegra } from './modal-regra'

function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

const MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']

function regraTexto(regra: CommissionRule | null) {
  if (!regra || !regra.ativo) return 'Sem regra'
  if (regra.tipo === 'valor_fixo_dia') return `${fmt(regra.valor_fixo ?? 0)}/dia trabalhado`
  return `${regra.percentual}% sobre ${regra.base ? BASE_LABEL[regra.base] : '—'}`
}

interface Props {
  companyId: string
  vendedores: VendedorComissao[]
  regraPadrao: CommissionRule | null
  funcionarios: { id: string; nome: string }[]
  mes: number
  ano: number
}

export function ComissoesClient({ companyId, vendedores, regraPadrao, funcionarios, mes, ano }: Props) {
  const router = useRouter()
  const [editandoPadrao, setEditandoPadrao] = useState(false)
  const [editandoFuncionario, setEditandoFuncionario] = useState<{ id: string; nome: string } | null>(null)
  const [adicionando, setAdicionando] = useState(false)
  const [novoFuncionarioId, setNovoFuncionarioId] = useState('')
  const [excluindo, setExcluindo] = useState<{ id: string; nome: string } | null>(null)
  const [actionId, setActionId] = useState<string | null>(null)

  function navigate(delta: number) {
    let m = mes + delta
    let a = ano
    if (m > 12) { m = 1; a++ }
    if (m < 1)  { m = 12; a-- }
    router.push(`/operacional/comissoes?mes=${m}&ano=${a}`)
  }

  const totalComissoes = vendedores.reduce((s, v) => s + v.valor_comissao, 0)
  const funcionariosSemRegraPropria = funcionarios.filter((f) => !vendedores.some((v) => v.employee_id === f.id && v.regra?.employee_id === f.id))

  async function confirmarExclusao() {
    if (!excluindo) return
    setActionId(excluindo.id)
    const r = await toast.promise(excluirRegraFuncionarioAction(companyId, excluindo.id), {
      loading: 'Removendo regra…', success: 'Regra removida — volta a usar a regra padrão.', error: 'Não foi possível remover a regra.',
    })
    setActionId(null)
    setExcluindo(null)
    if (!('error' in r)) router.refresh()
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Comissões</h1>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <button onClick={() => navigate(-1)} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors" style={{ color: 'var(--color-text-secondary)' }} aria-label="Mês anterior">
              <Icon name="chevron-left" size={16} />
            </button>
            <span className="text-sm font-semibold px-2 min-w-[120px] text-center" style={{ color: 'var(--color-text-primary)' }}>
              {MESES[mes - 1]} {ano}
            </span>
            <button onClick={() => navigate(1)} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors" style={{ color: 'var(--color-text-secondary)' }} aria-label="Próximo mês">
              <Icon name="chevron-right" size={16} />
            </button>
          </div>
          <Breadcrumb />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <SummaryCard icon="dollar" title="Total de comissões" value={fmt(totalComissoes)} caption={`${vendedores.length} ${vendedores.length === 1 ? 'vendedor' : 'vendedores'} no período`} />
        <div className="app-card p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>Regra padrão da empresa</p>
            <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>{regraTexto(regraPadrao)}</p>
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={() => setEditandoPadrao(true)}>Editar</Button>
        </div>
      </div>

      <div className="app-card p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold uppercase tracking-wide" style={{ color: 'var(--color-text-secondary)', letterSpacing: '0.05em' }}>
            Por vendedor
          </h2>
          {funcionariosSemRegraPropria.length > 0 && (
            <div className="flex items-center gap-2">
              <select
                value={novoFuncionarioId || funcionariosSemRegraPropria[0].id}
                onChange={(e) => setNovoFuncionarioId(e.target.value)}
                className="h-9 rounded-lg border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]"
                style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', backgroundColor: 'white' }}
              >
                {funcionariosSemRegraPropria.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
              </select>
              <Button type="button" size="sm" variant="secondary" onClick={() => setAdicionando(true)}>
                + Regra para funcionário
              </Button>
            </div>
          )}
        </div>

        {vendedores.length === 0 ? (
          <p className="text-sm py-8 text-center" style={{ color: 'var(--color-text-muted)' }}>
            Nenhuma venda atribuída a um vendedor neste período.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead style={{ backgroundColor: 'var(--color-bg-surface)' }}>
                <tr>
                  <th className="text-left px-4 py-2.5 font-medium" style={{ color: 'var(--color-text-secondary)' }}>Vendedor</th>
                  <th className="text-right px-4 py-2.5 font-medium" style={{ color: 'var(--color-text-secondary)' }}>Vendas</th>
                  <th className="text-left px-4 py-2.5 font-medium" style={{ color: 'var(--color-text-secondary)' }}>Regra aplicada</th>
                  <th className="text-right px-4 py-2.5 font-medium" style={{ color: 'var(--color-text-secondary)' }}>Comissão</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {vendedores.map((v) => {
                  const regraPropria = v.regra?.employee_id === v.employee_id
                  return (
                    <tr key={v.employee_id} className="border-t" style={{ borderColor: 'var(--color-bg-surface)' }}>
                      <td className="px-4 py-2.5" style={{ color: 'var(--color-text-primary)' }}>{v.nome}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>{fmt(v.faturamento)}</td>
                      <td className="px-4 py-2.5" style={{ color: 'var(--color-text-secondary)' }}>
                        {regraTexto(v.regra)}
                        {!regraPropria && v.regra && <span className="ml-1 text-xs" style={{ color: 'var(--color-text-muted)' }}>(padrão)</span>}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums" style={{ color: 'var(--color-text-primary)' }}>{fmt(v.valor_comissao)}</td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <button type="button" onClick={() => setEditandoFuncionario({ id: v.employee_id, nome: v.nome })}
                          className="p-1.5 rounded hover:bg-gray-100" style={{ color: 'var(--color-text-muted)' }} aria-label="Editar regra">
                          <Icon name="pencil" size={14} />
                        </button>
                        {regraPropria && (
                          <button type="button" disabled={actionId === v.employee_id} onClick={() => setExcluindo({ id: v.employee_id, nome: v.nome })}
                            className="p-1.5 rounded hover:bg-gray-100" style={{ color: 'var(--color-text-muted)' }} aria-label="Remover regra própria">
                            <Icon name="trash" size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ModalRegra
        open={editandoPadrao} onClose={() => setEditandoPadrao(false)}
        companyId={companyId} employeeId={null} regraAtual={regraPadrao}
      />

      <ModalRegra
        open={!!editandoFuncionario} onClose={() => setEditandoFuncionario(null)}
        companyId={companyId} employeeId={editandoFuncionario?.id ?? null} employeeNome={editandoFuncionario?.nome}
        regraAtual={vendedores.find((v) => v.employee_id === editandoFuncionario?.id)?.regra ?? null}
      />

      {adicionando && (
        <ModalRegra
          open={adicionando} onClose={() => setAdicionando(false)}
          companyId={companyId} employeeId={novoFuncionarioId || funcionariosSemRegraPropria[0]?.id || null}
          employeeNome={funcionarios.find((f) => f.id === (novoFuncionarioId || funcionariosSemRegraPropria[0]?.id))?.nome}
          regraAtual={null}
        />
      )}

      <ConfirmDialog
        open={!!excluindo}
        onClose={() => { if (!actionId) setExcluindo(null) }}
        onConfirm={confirmarExclusao}
        loading={!!actionId}
        title="Remover regra de comissão"
        confirmLabel="Remover"
        message={<p>Remover a regra própria de <strong>{excluindo?.nome}</strong>? Volta a usar a regra padrão da empresa.</p>}
      />
    </>
  )
}
