'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Icon } from '@/components/ui/icon'
import { AddButton } from '@/components/ui/add-button'
import { ActionMenu } from '@/components/ui/action-menu'
import { SearchField } from '@/components/ui/filter-select'
import { Tabs } from '@/components/ui/form-steps'
import { TABLE_HEAD_STYLE, TABLE_WRAPPER_CLASS, TH_CLASS, ROW_CLASS, ROW_STYLE } from '@/components/ui/table-styles'
import { toast } from '@/lib/toast'
import { ETAPAS_FUNIL, isEtapaFunil, origemTexto } from '@/lib/crm/types'
import { cancelarLeadAction, reativarLeadAction } from '../actions'
import type { Lead, ProximaReuniao } from '../queries'
import { CancelarLeadDialog, SeloEtapa, dataHoraTexto } from './crm-ui'

// CRM do Marketing, copiado do protótipo do Rodrigo (item 1 do PDF, dez/2026):
// três seções (Leads, Kanban, Leads não confirmados), sem agenda própria — as reuniões ficam na
// Agenda da Visão Geral. Cadastro, edição e ficha do lead abrem em página, não em pop-up.

export type SecaoCrm = 'leads' | 'kanban' | 'nao-confirmados'
const SECOES: { key: SecaoCrm; label: string }[] = [
  { key: 'leads', label: 'Leads' },
  { key: 'kanban', label: 'Kanban' },
  { key: 'nao-confirmados', label: 'Leads não confirmados' },
]

type Coluna = 'nome' | 'etapa' | 'origem' | 'reuniao' | 'entrada'

interface Props {
  leads: Lead[]
  proximasReunioes: Record<string, ProximaReuniao>
  companyId: string
  secao: SecaoCrm
}

const dataCurta = (iso: string) => new Date(iso).toLocaleDateString('pt-BR')
const iniciais = (nome: string) => nome.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()

export function CrmClient({ leads, proximasReunioes, companyId, secao: secaoInicial }: Props) {
  const router = useRouter()
  const [secao, setSecao] = useState<SecaoCrm>(secaoInicial)
  const [busca, setBusca] = useState('')
  const [ordem, setOrdem] = useState<{ col: Coluna; asc: boolean }>({ col: 'entrada', asc: false })
  const [cancelar, setCancelar] = useState<Lead | null>(null)
  const [processando, setProcessando] = useState<string | null>(null)

  function trocarSecao(s: SecaoCrm) {
    setSecao(s)
    setBusca('')
    router.replace(s === 'leads' ? '/marketing/crm' : `/marketing/crm?secao=${s}`, { scroll: false })
  }

  const abrir = (l: Lead) => router.push(`/marketing/crm/${l.id}`)
  const reuniaoTxt = (l: Lead) => (proximasReunioes[l.id] ? dataHoraTexto(proximasReunioes[l.id].data_hora) : 'Sem reunião marcada')

  const naoConfirmada = secao === 'nao-confirmados'
  const linhas = useMemo(() => {
    const q = busca.trim().toLowerCase()
    const base = leads.filter((l) => (naoConfirmada ? l.etapa === 'nao_confirmado' : isEtapaFunil(l.etapa)))
    const achados = base.filter((l) =>
      !q || [l.nome, l.empresa, origemTexto(l.origem, l.origem_outro), l.email, l.telefone].some((v) => (v ?? '').toLowerCase().includes(q)),
    )
    const chave = (l: Lead): string | number => {
      switch (ordem.col) {
        case 'nome': return l.nome.toLowerCase()
        case 'etapa': return ETAPAS_FUNIL.findIndex((e) => e.key === l.etapa)
        case 'origem': return origemTexto(l.origem, l.origem_outro).toLowerCase()
        case 'reuniao': return proximasReunioes[l.id]?.data_hora ?? '9'
        default: return l.created_at
      }
    }
    return [...achados].sort((a, b) => {
      const x = chave(a), y = chave(b)
      return (x < y ? -1 : x > y ? 1 : 0) * (ordem.asc ? 1 : -1)
    })
  }, [leads, busca, naoConfirmada, ordem, proximasReunioes])

  function ordenar(col: Coluna) {
    setOrdem((o) => (o.col === col ? { col, asc: !o.asc } : { col, asc: true }))
  }

  async function confirmarCancelamento() {
    if (!cancelar) return
    setProcessando(cancelar.id)
    const r = await toast.promise(cancelarLeadAction(cancelar.id, companyId), {
      loading: 'Cancelando…', success: 'Lead cancelado. Ele está em Leads não confirmados.', error: 'Não foi possível cancelar o lead.',
    })
    setProcessando(null)
    setCancelar(null)
    if (!('error' in r)) router.refresh()
  }

  async function reativar(l: Lead) {
    setProcessando(l.id)
    const r = await toast.promise(reativarLeadAction(l.id, companyId), {
      loading: 'Reativando…', success: 'Lead reativado. Ele voltou para Novo.', error: 'Não foi possível reativar o lead.',
    })
    setProcessando(null)
    if (!('error' in r)) router.refresh()
  }

  function Th({ col, children }: { col: Coluna; children: React.ReactNode }) {
    const ativo = ordem.col === col
    return (
      <th className={TH_CLASS} aria-sort={ativo ? (ordem.asc ? 'ascending' : 'descending') : 'none'}>
        <button type="button" onClick={() => ordenar(col)} className="inline-flex items-center gap-1 cursor-pointer hover:text-[var(--color-brand)]">
          {children}
          <span aria-hidden="true" style={{ opacity: ativo ? 1 : 0.4 }}>{ativo && !ordem.asc ? '▼' : '▲'}</span>
        </button>
      </th>
    )
  }

  return (
    <>
      <div className="flex flex-col min-h-[calc(100dvh-5.5rem)] md:min-h-[calc(100dvh-3rem)]">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>CRM</h1>
          <Breadcrumb />
        </div>

        <div className="-mb-2">
          <Tabs labels={SECOES.map((s) => s.label)} step={SECOES.findIndex((s) => s.key === secao)} onSelect={(i) => trocarSecao(SECOES[i].key)} />
        </div>

        {secao === 'kanban' ? (
          <div className="flex flex-col gap-4 flex-1 pt-2">
            <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
              Cada cartão é um lead em aberto. Clique no lead para abrir. A etapa muda na edição do lead e ao agendar ou cancelar reuniões na Agenda.
            </p>
            <div className="overflow-x-auto pb-2 -mx-1 px-1 flex-1 flex flex-col">
              <div className="flex gap-3 flex-1" style={{ minWidth: `${ETAPAS_FUNIL.length * 232}px` }}>
                {ETAPAS_FUNIL.map((etapa, n) => {
                  const cards = leads.filter((l) => l.etapa === etapa.key)
                  return (
                    <section key={etapa.key} aria-label={etapa.label} className="flex flex-col gap-3 rounded-2xl bg-white p-3 flex-1 min-w-[220px]" style={{ boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }}>
                      <header className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{n + 1}. {etapa.label}</h3>
                        <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold shrink-0" style={{ backgroundColor: '#F3F4F6', color: 'var(--color-text-secondary)' }}>{cards.length}</span>
                      </header>
                      {cards.length === 0 ? (
                        <div className="flex flex-col gap-2">
                          <div className="flex flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed py-6" style={{ borderColor: 'var(--color-card-border)', color: 'var(--color-text-muted)' }}>
                            <Icon name="inbox" size={26} />
                            <span className="text-sm">Vazio</span>
                          </div>
                          <p className="rounded-xl border-2 border-dashed px-2 py-3 text-center text-xs" style={{ borderColor: 'var(--color-card-border)', color: 'var(--color-text-muted)' }}>
                            Nada nesta etapa
                          </p>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2">
                          {cards.map((l) => (
                            <button
                              key={l.id}
                              type="button"
                              onClick={() => abrir(l)}
                              className="rounded-xl border bg-white p-3 flex flex-col gap-1 text-left cursor-pointer hover:bg-gray-50"
                              style={{ borderColor: 'var(--color-card-border)' }}
                            >
                              <span className="text-sm font-bold break-words" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{l.nome}</span>
                              <span className="text-xs truncate" style={{ color: 'var(--color-text-muted)' }}>{l.empresa || 'sem empresa'}</span>
                              <span className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>{reuniaoTxt(l)} · {origemTexto(l.origem, l.origem_outro)}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </section>
                  )
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="app-card p-5 flex flex-col gap-4 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold" style={{ color: 'var(--color-sidebar-text)' }}>
                {linhas.length} {naoConfirmada ? (linhas.length === 1 ? 'lead não confirmado' : 'leads não confirmados') : linhas.length === 1 ? 'lead' : 'leads'}
              </p>
              <AddButton onClick={() => router.push('/marketing/crm/novo')} label="Novo lead" />
            </div>

            <SearchField value={busca} onChange={setBusca} placeholder="Pesquisar por nome, empresa, origem, e-mail ou telefone..." />

            {linhas.length === 0 ? (
              <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm" style={{ borderColor: 'var(--color-card-border)', color: 'var(--color-text-muted)' }}>
                {busca ? 'Nenhum lead com essa busca.' : naoConfirmada ? 'Nenhum lead não confirmado.' : 'Nenhum lead em aberto.'}
              </p>
            ) : (
              <div className={TABLE_WRAPPER_CLASS}>
                <table className="w-full text-sm">
                  <thead style={TABLE_HEAD_STYLE}>
                    <tr>
                      <Th col="nome">Lead</Th>
                      <Th col="etapa">Status</Th>
                      <Th col="origem">Origem</Th>
                      <Th col="reuniao">Próxima reunião</Th>
                      <Th col="entrada">Entrada</Th>
                      <th className={TH_CLASS}><span className="sr-only">Ações</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {linhas.map((l) => (
                      <tr key={l.id} className={`${ROW_CLASS} cursor-pointer`} style={{ ...ROW_STYLE, opacity: processando === l.id ? 0.6 : 1 }} onClick={() => abrir(l)}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3 min-w-[200px]">
                            <span className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 text-xs font-bold" style={{ backgroundColor: 'var(--color-brand-light)', color: 'var(--color-brand)' }}>{iniciais(l.nome)}</span>
                            <div className="min-w-0">
                              <p className="font-semibold truncate" style={{ color: 'var(--color-text-primary)' }}>{l.nome}</p>
                              <p className="text-xs truncate" style={{ color: 'var(--color-text-muted)' }}>{l.empresa || 'sem empresa'}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3"><SeloEtapa etapa={l.etapa} /></td>
                        <td className="px-4 py-3 whitespace-nowrap">{origemTexto(l.origem, l.origem_outro)}</td>
                        <td className="px-4 py-3 whitespace-nowrap">{reuniaoTxt(l)}</td>
                        <td className="px-4 py-3 whitespace-nowrap">{dataCurta(l.created_at)}</td>
                        <td className="px-2 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <ActionMenu
                            label={`Ações de ${l.nome}`}
                            items={[
                              { icon: 'eye', label: 'Visualizar', onClick: () => abrir(l) },
                              { icon: 'pencil', label: 'Editar', onClick: () => router.push(`/marketing/crm/${l.id}/editar`) },
                              l.etapa === 'nao_confirmado'
                                ? { icon: 'check', label: 'Reativar', onClick: () => reativar(l), disabled: processando === l.id }
                                : { icon: 'eye-off', label: 'Cancelar', tone: 'danger', onClick: () => setCancelar(l), disabled: processando === l.id },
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
        )}
      </div>

      <CancelarLeadDialog
        open={!!cancelar}
        nome={cancelar?.nome}
        loading={!!cancelar && processando === cancelar.id}
        onClose={() => { if (!processando) setCancelar(null) }}
        onConfirm={confirmarCancelamento}
      />
    </>
  )
}
