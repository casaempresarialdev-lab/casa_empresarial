'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { toast } from '@/lib/toast'
import { dataBr, faseCed, formatoCed, numeroBr, redeCed, statusCed } from '@/lib/marketing/calendario'
import { excluirIdeiaAction } from '../actions'
import type { IdeiaMarketing } from '../queries'
import { ExcluirDialog, SeloStatus } from './ced-ui'
import { FormIdeia, FormPublicacao, inicialAgendar, inicialDuplicar } from './formularios'

// Ficha da ideia (protótipo): Voltar às ideias, Editar, Duplicar, Agendar e Excluir, e todos os
// campos da ficha de conteúdo. Abre em página própria, como a ficha do lead no CRM.

const fieldLabel: React.CSSProperties = { color: 'var(--color-text-muted)', fontSize: '0.7rem', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 2, display: 'block' }
const fieldValue: React.CSSProperties = { color: 'var(--color-text-primary)', fontSize: '0.875rem', fontWeight: 500, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }

type Form = null | 'editar' | 'duplicar' | 'agendar'

export function IdeiaFicha({ ideia: i, companyId }: { ideia: IdeiaMarketing; companyId: string }) {
  const router = useRouter()
  const [form, setForm] = useState<Form>(null)
  const [excluir, setExcluir] = useState(false)
  const [excluindo, setExcluindo] = useState(false)
  const voltar = '/marketing/calendario?aba=ideias'

  const abrirForm = (f: Form) => { setForm(f); window.scrollTo({ top: 0, behavior: 'smooth' }) }

  async function confirmarExclusao() {
    setExcluindo(true)
    const r = await excluirIdeiaAction(companyId, i.id)
    setExcluindo(false)
    if ('error' in r) { toast.error(r.error); return }
    toast('Ideia excluída.')
    router.push(voltar)
    router.refresh()
  }

  const link = i.link && /^https?:\/\//.test(i.link)
    ? <a href={i.link} target="_blank" rel="noopener noreferrer" className="underline" style={{ color: 'var(--color-brand)' }}>{i.link}</a>
    : i.link

  // Mesma ordem dos campos do protótipo; os textos longos ocupam a linha inteira
  const campos: [string, React.ReactNode, boolean?][] = [
    ['Status', statusCed(i.status)], ['Data', dataBr(i.data)], ['Dia', i.dia_semana], ['Rede', redeCed(i.rede)],
    ['Formato', formatoCed(i.formato)], ['Funil', faseCed(i.fase)], ['Tipo de gancho', i.tipo_gancho], ['Tema', i.titulo],
    ['Gancho (3 primeiros segundos)', i.gancho, true], ['Roteiro / desenvolvimento', i.roteiro, true], ['CTA', i.cta],
    ['Legenda', i.legenda, true], ['Link do post', link, true],
    ['Visualizações', i.visualizacoes != null ? numeroBr(i.visualizacoes) : null], ['Salvamentos', i.salvamentos != null ? numeroBr(i.salvamentos) : null],
    ['Compartilhamentos', i.compartilhamentos != null ? numeroBr(i.compartilhamentos) : null], ['Novos seguidores', i.novos_seguidores != null ? numeroBr(i.novos_seguidores) : null],
    ['Análise / aprendizado', i.analise, true], ['Estratégia', i.estrategia], ['Objetivo', i.objetivo],
    ['Comentários', i.comentarios != null ? numeroBr(i.comentarios) : null], ['Visitas ao perfil', i.visitas_perfil != null ? numeroBr(i.visitas_perfil) : null],
  ]

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-6">
        <div className="flex items-center gap-2 min-w-0">
          <button type="button" onClick={() => router.push(voltar)} className="p-2 rounded-lg hover:bg-gray-100 transition-colors" style={{ color: 'var(--color-text-muted)' }} aria-label="Voltar às ideias">
            <Icon name="chevron-left" size={18} />
          </button>
          <div className="min-w-0">
            <h1 className="text-3xl font-extrabold animate-enter truncate" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>{i.titulo}</h1>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <span className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Ideia</span>
              <SeloStatus status={i.status} />
            </div>
          </div>
        </div>
        <Breadcrumb current={i.titulo} segmentLabels={{ ideias: 'Ideias' }} />
      </div>

      <div className="flex flex-wrap justify-end gap-2 mb-4">
        <Button type="button" variant="secondary" size="sm" onClick={() => abrirForm('editar')}>Editar</Button>
        <Button type="button" variant="secondary" size="sm" onClick={() => abrirForm('duplicar')}>Duplicar</Button>
        <Button type="button" variant="secondary" size="sm" onClick={() => abrirForm('agendar')}>Agendar</Button>
        <Button type="button" variant="danger" size="sm" onClick={() => setExcluir(true)}>Excluir</Button>
      </div>

      {form === 'editar' && (
        <FormIdeia key="editar" companyId={companyId} ideia={i} onSalvo={() => { setForm(null); router.refresh() }} onCancel={() => setForm(null)} />
      )}
      {form === 'duplicar' && (
        <FormIdeia key="duplicar" companyId={companyId} inicial={inicialDuplicar(i)}
          onSalvo={(id) => { setForm(null); router.push(`/marketing/calendario/ideias/${id}`); router.refresh() }} onCancel={() => setForm(null)} />
      )}
      {form === 'agendar' && (
        <FormPublicacao key="agendar" companyId={companyId} ideiaId={i.id} inicial={inicialAgendar(i)}
          onSalvo={(d) => { setForm(null); router.push(`/marketing/calendario?dia=${d.slice(0, 10)}`); router.refresh() }} onCancel={() => setForm(null)} />
      )}

      <div className="app-card p-6">
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-4">
          {campos.map(([label, valor, largo]) => (
            <div key={label} className={largo ? 'sm:col-span-2 lg:col-span-4' : undefined}>
              <dt style={fieldLabel}>{label}</dt>
              <dd style={fieldValue}>{valor || '—'}</dd>
            </div>
          ))}
        </dl>
      </div>

      <ExcluirDialog tipo={excluir ? 'ideia' : null} nome={i.titulo} loading={excluindo} onClose={() => setExcluir(false)} onConfirm={confirmarExclusao} />
    </div>
  )
}
