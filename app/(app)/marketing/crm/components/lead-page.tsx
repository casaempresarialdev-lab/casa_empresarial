'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { toast } from '@/lib/toast'
import { origemTexto } from '@/lib/crm/types'
import { cancelarLeadAction, reativarLeadAction } from '../actions'
import type { Lead, ReuniaoLead } from '../queries'
import { ModalEvento } from '../../../calendario/components/modal-evento'
import { CancelarLeadDialog, SeloEtapa, dataHoraTexto } from './crm-ui'

// Ficha do lead (protótipo: cabeçalho com selos e ações, resumo, cards Contato / De onde veio /
// Interesse e observações, e o histórico de reuniões). As reuniões NÃO têm agenda própria: são
// eventos da Agenda da Visão Geral (modelo padrão do sistema) ligados ao lead.

const sectionTitle: React.CSSProperties = { color: 'var(--color-primary-darker)', fontSize: '0.8rem', fontWeight: 600, marginBottom: 12, paddingBottom: 6, borderBottom: '1px solid var(--color-bg-surface)' }
const fieldLabel: React.CSSProperties = { color: 'var(--color-text-muted)', fontSize: '0.7rem', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 2, display: 'block' }
const fieldValue: React.CSSProperties = { color: 'var(--color-text-primary)', fontSize: '0.875rem', fontWeight: 500, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }

const dataBr = (iso?: string | null) => {
  if (!iso) return null
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

function Campo({ label, valor }: { label: string; valor?: string | null }) {
  return (
    <div>
      <span style={fieldLabel}>{label}</span>
      <span style={fieldValue}>{valor || 'Não informado'}</span>
    </div>
  )
}

interface Props {
  lead: Lead
  reunioes: ReuniaoLead[]
  companyId: string
}

export function LeadPage({ lead, reunioes, companyId }: Props) {
  const router = useRouter()
  const [agendar, setAgendar] = useState(false)
  const [cancelar, setCancelar] = useState(false)
  const [busy, setBusy] = useState(false)

  const naoConfirmado = lead.etapa === 'nao_confirmado'
  const convertido = lead.etapa === 'convertido'
  const agora = new Date().toISOString()
  const proxima = [...reunioes].filter((r) => r.data_hora >= agora).sort((a, b) => a.data_hora.localeCompare(b.data_hora))[0]
  const origem = origemTexto(lead.origem, lead.origem_outro)

  async function confirmarCancelamento() {
    setBusy(true)
    const r = await toast.promise(cancelarLeadAction(lead.id, companyId), {
      loading: 'Cancelando…', success: 'Lead cancelado. Ele está em Leads não confirmados.', error: 'Não foi possível cancelar o lead.',
    })
    setBusy(false)
    setCancelar(false)
    if (!('error' in r)) router.refresh()
  }

  async function reativar() {
    setBusy(true)
    const r = await toast.promise(reativarLeadAction(lead.id, companyId), {
      loading: 'Reativando…', success: 'Lead reativado. Ele voltou para Novo.', error: 'Não foi possível reativar o lead.',
    })
    setBusy(false)
    if (!('error' in r)) router.refresh()
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-6">
        <div className="flex items-center gap-2 min-w-0">
          <button type="button" onClick={() => router.push('/marketing/crm')} className="p-2 rounded-lg hover:bg-gray-100 transition-colors" style={{ color: 'var(--color-text-muted)' }} aria-label="Voltar para CRM">
            <Icon name="chevron-left" size={18} />
          </button>
          <div className="min-w-0">
            <h1 className="text-3xl font-extrabold animate-enter truncate" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>{lead.nome}</h1>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <span className="text-sm" style={{ color: 'var(--color-text-muted)' }}>{lead.empresa || 'Lead'}</span>
              <SeloEtapa etapa={lead.etapa} />
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium" style={{ backgroundColor: '#F1F1F1', color: '#6B7280' }}>{origem}</span>
            </div>
          </div>
        </div>
        <Breadcrumb current={lead.nome} />
      </div>

      <div className="flex flex-wrap justify-end gap-2 mb-4">
        {convertido ? (
          lead.contact_id && <Button type="button" variant="secondary" size="sm" onClick={() => router.push(`/operacional/contatos/${lead.contact_id}`)}>Ver em Contatos</Button>
        ) : (
          <>
            <Button type="button" variant="secondary" size="sm" onClick={() => router.push(`/marketing/crm/${lead.id}/editar`)}>Editar</Button>
            {naoConfirmado
              ? <Button type="button" variant="secondary" size="sm" loading={busy} onClick={reativar}>Reativar</Button>
              : <Button type="button" variant="danger" size="sm" onClick={() => setCancelar(true)}>Cancelar</Button>}
          </>
        )}
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[['Origem', origem], ['Etapa', null], ['Próxima reunião', proxima ? dataHoraTexto(proxima.data_hora) : 'Sem reunião marcada'], ['Entrada', dataBr(lead.created_at)]].map(([l, v]) => (
            <div key={l} className="app-card p-4">
              <span style={fieldLabel}>{l}</span>
              {l === 'Etapa' ? <SeloEtapa etapa={lead.etapa} /> : <span className="text-base font-bold" style={{ color: 'var(--color-text-primary)' }}>{v}</span>}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="app-card p-6">
            <p style={sectionTitle}>Contato</p>
            <div className="flex flex-col gap-3">
              <Campo label="Nome" valor={lead.nome} />
              <Campo label="Empresa" valor={lead.empresa} />
              <Campo label="Telefone" valor={lead.telefone} />
              <Campo label="E-mail" valor={lead.email} />
              <Campo label="Nascimento ou abertura" valor={dataBr(lead.data_nascimento)} />
            </div>
          </div>
          <div className="app-card p-6">
            <p style={sectionTitle}>De onde veio</p>
            <div className="flex flex-col gap-3">
              <Campo label="Origem" valor={origem} />
              <Campo label="Campanha ou publicação" valor={lead.campanha} />
              <Campo label="Data de entrada" valor={dataBr(lead.created_at)} />
            </div>
          </div>
          <div className="app-card p-6">
            <p style={sectionTitle}>Interesse e observações</p>
            <div className="flex flex-col gap-3">
              <Campo label="Interesse" valor={lead.interesse} />
              <Campo label="Observações" valor={lead.observacoes} />
            </div>
          </div>
        </div>

        <div className="app-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3" style={{ ...sectionTitle, fontSize: undefined }}>
            <span style={{ fontSize: '0.8rem' }}>Reuniões</span>
            {!convertido && !naoConfirmado && (
              <Button type="button" variant={reunioes.length ? 'secondary' : 'primary'} size="sm" onClick={() => setAgendar(true)}>Agendar reunião</Button>
            )}
          </div>
          <p className="text-xs mb-3" style={{ color: 'var(--color-text-muted)' }}>
            As reuniões ficam na Agenda da Visão Geral. Para editar ou cancelar, abra a reunião na Agenda.
          </p>
          {reunioes.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Nenhuma reunião marcada com este lead.</p>
          ) : (
            <ul className="flex flex-col divide-y" style={{ borderColor: 'var(--color-bg-surface)' }}>
              {reunioes.map((r) => {
                const passou = r.data_hora < agora
                return (
                  <li key={r.id} className="py-3 flex flex-wrap items-start gap-x-6 gap-y-1">
                    <span className="text-sm font-semibold w-44 shrink-0" style={{ color: 'var(--color-text-primary)' }}>
                      {dataHoraTexto(r.data_hora)}
                      {passou && <span className="block text-xs font-normal" style={{ color: 'var(--color-text-muted)' }}>(já passou)</span>}
                    </span>
                    <div className="flex-1 min-w-[200px]">
                      <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>{r.titulo}</p>
                      <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{[r.local, r.descricao].filter(Boolean).join(' · ') || 'Sem observações.'}</p>
                    </div>
                    <Link href={`/dashboard?evento=${r.id}`} className="text-sm font-medium inline-flex items-center gap-1" style={{ color: 'var(--color-brand)' }}>
                      Abrir na Agenda <Icon name="chevron-right" size={14} />
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>

      {agendar && (
        <ModalEvento
          open={agendar}
          onClose={() => { setAgendar(false); router.refresh() }}
          evento={null}
          leadId={lead.id}
          tituloSugerido={`Reunião com ${lead.nome}`}
        />
      )}

      <CancelarLeadDialog open={cancelar} nome={lead.nome} loading={busy} onClose={() => { if (!busy) setCancelar(false) }} onConfirm={confirmarCancelamento} />
    </div>
  )
}
