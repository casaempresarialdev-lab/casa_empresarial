'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { toast } from '@/lib/toast'
import { ETAPAS_FUNIL, ORIGENS_LEAD, isEtapaFunil } from '@/lib/crm/types'
import { criarLeadAction, atualizarLeadAction } from '../actions'
import type { Lead } from '../queries'

// Formulário do lead em página inteira (protótipo: seções Lead, De onde veio e Acompanhamento,
// "← Voltar" no topo e Salvar/Cancelar no fim). Substitui o antigo modal.

const labelSty = { color: 'var(--color-text-secondary)' }
const fieldCls = 'h-10 w-full rounded-lg border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]'
const fieldSty = { borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', backgroundColor: '#fff' }
const areaCls = 'w-full rounded-lg border px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]'

function Ajuda({ children }: { children: React.ReactNode }) {
  return <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{children}</p>
}

function Secao({ titulo, descricao, children }: { titulo: string; descricao: string; children: React.ReactNode }) {
  return (
    <section className="app-card p-6 flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{titulo}</h2>
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>{descricao}</p>
      </div>
      {children}
    </section>
  )
}

interface Props {
  companyId: string
  lead: Lead | null
}

export function LeadFormPage({ companyId, lead }: Props) {
  const router = useRouter()
  const editando = !!lead
  const [origem, setOrigem] = useState(lead?.origem ?? '')
  const [salvando, setSalvando] = useState(false)
  const mostraEtapa = !lead || isEtapaFunil(lead.etapa)
  const voltarPara = editando ? `/marketing/crm/${lead!.id}` : '/marketing/crm'
  const titulo = editando ? 'Editar lead' : 'Novo lead'

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSalvando(true)
    const formData = new FormData(e.currentTarget)
    const r = await (editando ? atualizarLeadAction(lead!.id, companyId, formData) : criarLeadAction(companyId, formData))
    setSalvando(false)
    if ('error' in r && r.error) { toast.error(r.error); return }
    if (!('id' in r)) return
    if (r.contactId) {
      // Proposta aprovada: o lead virou cliente — abre o cadastro dele em Contatos
      toast('Proposta aprovada: o lead agora é cliente. Complete o CPF ou CNPJ em Contatos.')
      router.push(`/operacional/contatos/${r.contactId}`)
    } else {
      toast(editando ? 'Lead atualizado.' : 'Lead cadastrado.')
      router.push(`/marketing/crm/${r.id}`)
    }
    router.refresh()
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="flex items-center gap-2 min-w-0">
          <button type="button" onClick={() => router.push(voltarPara)} className="p-2 rounded-lg hover:bg-gray-100 transition-colors" style={{ color: 'var(--color-text-muted)' }} aria-label="Voltar">
            <Icon name="chevron-left" size={18} />
          </button>
          <h1 className="text-3xl font-extrabold animate-enter truncate" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>{titulo}</h1>
        </div>
        <Breadcrumb current={editando ? 'Editar' : undefined} segmentLabels={editando ? { [lead!.id]: lead!.nome } : undefined} />
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <Secao titulo="Lead" descricao="Quem é a pessoa ou empresa que pode virar cliente.">
          <Input label="Nome *" name="nome" defaultValue={lead?.nome} required maxLength={150} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Empresa" name="empresa" defaultValue={lead?.empresa ?? ''} maxLength={150} />
            <Input label="Telefone" name="telefone" defaultValue={lead?.telefone ?? ''} maxLength={30} />
            <Input label="E-mail" type="email" name="email" defaultValue={lead?.email ?? ''} maxLength={150} />
            <div className="flex flex-col gap-1">
              <Input label="Data de nascimento ou de abertura" type="date" name="data_nascimento" defaultValue={lead?.data_nascimento ?? ''} />
              <Ajuda>Serve para avisos e campanhas.</Ajuda>
            </div>
          </div>
        </Secao>

        <Secao titulo="De onde veio" descricao="O meio pelo qual o lead chegou até você.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1">
              <label htmlFor="lead-origem" className="text-sm font-medium" style={labelSty}>Origem *</label>
              <select id="lead-origem" name="origem" value={origem} onChange={(e) => setOrigem(e.target.value)} className={fieldCls} style={fieldSty} required>
                <option value="">Selecione</option>
                {ORIGENS_LEAD.map((o) => <option key={o} value={o}>{o}</option>)}
                {/* Lead antigo com origem que saiu da lista (ex.: Facebook): continua aparecendo */}
                {origem && !(ORIGENS_LEAD as readonly string[]).includes(origem) && <option value={origem}>{origem}</option>}
              </select>
              <Ajuda>Email marketing, Instagram, YouTube ou outro meio.</Ajuda>
            </div>
            {origem === 'Outro' && (
              <div className="flex flex-col gap-1">
                <Input label="Qual outro meio? *" name="origem_outro" defaultValue={lead?.origem_outro ?? ''} maxLength={100} />
                <Ajuda>Exemplo: feira, panfleto, evento.</Ajuda>
              </div>
            )}
            <div className="flex flex-col gap-1 sm:col-span-2">
              <Input label="Campanha ou publicação" name="campanha" defaultValue={lead?.campanha ?? ''} maxLength={150} />
              <Ajuda>Exemplo: newsletter de novembro, reels da promoção.</Ajuda>
            </div>
          </div>
        </Secao>

        <Secao titulo="Acompanhamento" descricao="Em que ponto está a conversa e o que o lead procura.">
          {mostraEtapa && (
            <div className="flex flex-col gap-1 sm:max-w-[50%]">
              <label htmlFor="lead-etapa" className="text-sm font-medium" style={labelSty}>Etapa *</label>
              <select id="lead-etapa" name="etapa" defaultValue={lead?.etapa ?? 'novo'} className={fieldCls} style={fieldSty} required>
                {ETAPAS_FUNIL.map((e) => <option key={e.key} value={e.key}>{e.label}</option>)}
              </select>
              <Ajuda>A etapa muda para Reunião marcada quando você agenda uma reunião. Ao escolher Proposta aprovada, o lead vira cliente em Contatos automaticamente.</Ajuda>
            </div>
          )}
          <div className="flex flex-col gap-1">
            <label htmlFor="lead-interesse" className="text-sm font-medium" style={labelSty}>Interesse</label>
            <textarea id="lead-interesse" name="interesse" rows={3} maxLength={1000} defaultValue={lead?.interesse ?? ''} className={areaCls} style={fieldSty} />
            <Ajuda>O que o lead procura ou pediu.</Ajuda>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="lead-observacoes" className="text-sm font-medium" style={labelSty}>Observações</label>
            <textarea id="lead-observacoes" name="observacoes" rows={3} maxLength={1000} defaultValue={lead?.observacoes ?? ''} className={areaCls} style={fieldSty} />
            <Ajuda>Anotações internas sobre este lead.</Ajuda>
          </div>
        </Secao>

        <div className="flex justify-end gap-2 pb-4">
          <Button type="button" variant="secondary" onClick={() => router.push(voltarPara)} disabled={salvando}>Cancelar</Button>
          <Button type="submit" loading={salvando}>Salvar</Button>
        </div>
      </form>
    </div>
  )
}
