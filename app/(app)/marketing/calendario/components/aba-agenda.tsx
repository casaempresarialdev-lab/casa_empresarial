'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AddButton } from '@/components/ui/add-button'
import { ActionMenu } from '@/components/ui/action-menu'
import { Icon } from '@/components/ui/icon'
import { cn } from '@/lib/utils'
import { toast } from '@/lib/toast'
import {
  CED_STATUS, COR_PUBLICACAO, corPublicacao, dataBr, faseCed, formatoCed, hojeIso, redeCed,
} from '@/lib/marketing/calendario'
import { excluirPublicacaoAction, mudarStatusPublicacaoAction } from '../actions'
import type { ConteudoMarketing } from '../queries'
import { ExcluirDialog } from './ced-ui'
import { FormIdeia, FormPublicacao } from './formularios'

// Aba Agenda (protótipo): calendário do mês com as publicações escritas nos dias, nas cores
// para hoje / atrasada / agendada / concluída; ao lado, a lista do dia escolhido, onde o status
// muda direto. "Adicionar" abre o Novo item (publicação ou ideia) no topo da aba.

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const MAX_NO_DIA = 3
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const ordemStatus = (s: string) => CED_STATUS.findIndex((x) => x.id === s)

type Form = null | { tipo: 'novo'; como: 'pub' | 'ideia' } | { tipo: 'editar'; pub: ConteudoMarketing }

interface Props {
  conteudos: ConteudoMarketing[]
  companyId: string
  diaInicial: string | null
}

export function AbaAgenda({ conteudos, companyId, diaInicial }: Props) {
  const router = useRouter()
  const hoje = hojeIso()
  const inicio = diaInicial && /^\d{4}-\d{2}-\d{2}$/.test(diaInicial) ? diaInicial : hoje
  const [sel, setSel] = useState(inicio)
  const [ano, setAno] = useState(+inicio.slice(0, 4))
  const [mes, setMes] = useState(+inicio.slice(5, 7) - 1)
  const [form, setForm] = useState<Form>(null)
  const [excluir, setExcluir] = useState<ConteudoMarketing | null>(null)
  const [excluindo, setExcluindo] = useState(false)
  const [mudando, setMudando] = useState<string | null>(null)

  const porDia = useMemo(() => {
    const m = new Map<string, ConteudoMarketing[]>()
    for (const c of conteudos) {
      if (!c.data_publicacao) continue
      const k = c.data_publicacao.slice(0, 10)
      m.set(k, [...(m.get(k) ?? []), c])
    }
    return m
  }, [conteudos])

  const prefixoMes = iso(ano, mes, 1).slice(0, 7)
  const doMes = conteudos.filter((c) => c.data_publicacao?.startsWith(prefixoMes)).length
  const doDia = [...(porDia.get(sel) ?? [])].sort((a, b) => ordemStatus(a.status) - ordemStatus(b.status))
  const offset = new Date(ano, mes, 1).getDay()
  const diasNoMes = new Date(ano, mes + 1, 0).getDate()

  function navegar(n: number) {
    const d = new Date(ano, mes + n, 1)
    setAno(d.getFullYear()); setMes(d.getMonth())
  }
  function irPara(d: string) {
    setSel(d); setAno(+d.slice(0, 4)); setMes(+d.slice(5, 7) - 1)
  }

  async function mudarStatus(c: ConteudoMarketing, status: string) {
    setMudando(c.id)
    const r = await mudarStatusPublicacaoAction(companyId, c.id, status)
    setMudando(null)
    if ('error' in r) { toast.error(r.error); return }
    toast('Status atualizado.')
    router.refresh()
  }

  async function confirmarExclusao() {
    if (!excluir) return
    setExcluindo(true)
    const r = await excluirPublicacaoAction(companyId, excluir.id)
    setExcluindo(false)
    if ('error' in r) { toast.error(r.error); return }
    toast('Publicação excluída.')
    setExcluir(null)
    router.refresh()
  }

  // O formulário aparece no topo da aba: rola até ele
  const abrirForm = (f: Form) => { setForm(f); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const fechar = () => setForm(null)
  const salvoPub = (d: string) => { setForm(null); if (d) irPara(d.slice(0, 10)); router.refresh() }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
          {doMes} {doMes === 1 ? 'publicação' : 'publicações'} em {MESES[mes]}
        </p>
        <AddButton onClick={() => setForm({ tipo: 'novo', como: 'pub' })} label="Adicionar" />
      </div>

      {form?.tipo === 'novo' && form.como === 'pub' && (
        <FormPublicacao key="novo-pub" companyId={companyId} inicial={{ data_publicacao: sel, status: 'ideia' }}
          tipo="pub" onTipo={(como) => setForm({ tipo: 'novo', como })} onSalvo={salvoPub} onCancel={fechar} />
      )}
      {form?.tipo === 'novo' && form.como === 'ideia' && (
        <FormIdeia key="novo-ideia" companyId={companyId} tipo="ideia" onTipo={(como) => setForm({ tipo: 'novo', como })}
          onSalvo={() => { setForm(null); router.refresh() }} onCancel={fechar} />
      )}
      {form?.tipo === 'editar' && (
        <FormPublicacao key={form.pub.id} companyId={companyId} publicacao={form.pub} onSalvo={salvoPub} onCancel={fechar} />
      )}

      {/* Como no protótipo: calendário na largura toda e a lista do dia logo abaixo */}
      <div className="flex flex-col gap-4">
        {/* Calendário do mês */}
        <div className="app-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => navegar(-1)} aria-label="Mês anterior" className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-gray-100 cursor-pointer" style={{ color: 'var(--color-text-secondary)' }}>
                <Icon name="chevron-left" size={18} />
              </button>
              <h2 className="text-lg font-bold min-w-44 text-center capitalize" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }} aria-live="polite">
                {MESES[mes]} {ano}
              </h2>
              <button type="button" onClick={() => navegar(1)} aria-label="Próximo mês" className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-gray-100 cursor-pointer" style={{ color: 'var(--color-text-secondary)' }}>
                <Icon name="chevron-right" size={18} />
              </button>
            </div>
            <button type="button" onClick={() => irPara(hoje)} className="h-8 px-3 rounded-lg text-sm font-semibold border cursor-pointer hover:bg-[var(--color-brand-light)]" style={{ borderColor: 'var(--color-brand)', color: 'var(--color-brand)' }}>
              Hoje
            </button>
          </div>

          <div className="grid grid-cols-7 gap-px rounded-xl overflow-hidden border" style={{ backgroundColor: 'var(--color-bg-surface)', borderColor: 'var(--color-bg-surface)' }} role="group" aria-label="Dias do mês">
            {SEMANA.map((s) => (
              <div key={s} aria-hidden="true" className="bg-white py-2 text-center text-xs font-semibold" style={{ color: 'var(--color-text-muted)' }}>{s}</div>
            ))}
            {Array.from({ length: offset }, (_, i) => <div key={`v${i}`} className="bg-white" aria-hidden="true" />)}
            {Array.from({ length: diasNoMes }, (_, i) => {
              const d = i + 1
              const k = iso(ano, mes, d)
              const lista = porDia.get(k) ?? []
              const ehHoje = k === hoje
              const ehSel = k === sel
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => irPara(k)}
                  aria-pressed={ehSel}
                  aria-label={`${d} de ${MESES[mes]} de ${ano}${lista.length ? `, ${lista.length} ${lista.length === 1 ? 'publicação' : 'publicações'}` : ''}`}
                  className={cn('bg-white min-h-20 sm:min-h-24 p-1.5 flex flex-col items-stretch gap-1 text-left cursor-pointer transition-colors hover:bg-gray-50 min-w-0', ehSel && 'ring-2 ring-inset ring-[var(--color-brand)]')}
                >
                  <span className={cn('self-end w-6 h-6 rounded-full flex items-center justify-center text-xs', ehHoje && 'font-bold')}
                    style={ehHoje ? { backgroundColor: 'var(--color-brand)', color: '#fff' } : { color: 'var(--color-text-primary)' }}>
                    {d}
                  </span>
                  {lista.slice(0, MAX_NO_DIA).map((c) => {
                    const cor = COR_PUBLICACAO[corPublicacao(c, hoje)]
                    return (
                      <span key={c.id} title={`${c.titulo} (${cor.label.toLowerCase()})`} className="hidden sm:block truncate rounded px-1.5 py-0.5 text-[11px] font-medium" style={{ backgroundColor: cor.fundo, color: cor.cor }}>
                        {c.titulo}
                      </span>
                    )
                  })}
                  {lista.length > MAX_NO_DIA && (
                    <span className="hidden sm:block text-[11px] font-semibold px-1" style={{ color: 'var(--color-text-muted)' }}>+{lista.length - MAX_NO_DIA}</span>
                  )}
                  {/* Celular: um ponto na cor da publicação mais urgente */}
                  {lista.length > 0 && (
                    <span className="sm:hidden self-center w-1.5 h-1.5 rounded-full" style={{ backgroundColor: COR_PUBLICACAO[corPublicacao(lista[0], hoje)].cor }} />
                  )}
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3" aria-label="Legenda das cores">
            {(['hoje', 'atrasada', 'agendada', 'concluida'] as const).map((k) => (
              <span key={k} className="inline-flex items-center gap-1.5 text-xs" style={{ color: 'var(--color-text-muted)' }}>
                <i className="inline-block w-3 h-3 rounded-sm" style={{ backgroundColor: COR_PUBLICACAO[k].fundo, border: `1px solid ${COR_PUBLICACAO[k].cor}` }} />
                {COR_PUBLICACAO[k].label}
              </span>
            ))}
          </div>
        </div>

        {/* Lista do dia escolhido */}
        <div className="app-card p-5 flex flex-col gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>{sel === hoje ? 'Hoje' : 'Dia selecionado'}</p>
            <p className="font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{dataBr(sel)}</p>
          </div>
          {doDia.length === 0 ? (
            <p className="text-sm py-4 text-center" style={{ color: 'var(--color-text-muted)' }}>Nenhuma publicação neste dia.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {doDia.map((c) => {
                const cor = COR_PUBLICACAO[corPublicacao(c, hoje)]
                return (
                  <li key={c.id} className="rounded-xl border p-3 flex items-start gap-2" style={{ borderColor: 'var(--color-bg-surface)', borderLeft: `4px solid ${cor.cor}`, opacity: mudando === c.id ? 0.6 : 1 }}>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)', overflowWrap: 'anywhere' }}>{c.titulo}</p>
                      <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                        {[formatoCed(c.formato), redeCed(c.canal), faseCed(c.fase)].filter(Boolean).join(' · ') || 'Sem detalhes'}
                      </p>
                      <label htmlFor={`ces-${c.id}`} className="sr-only">Status de {c.titulo}</label>
                      <select
                        id={`ces-${c.id}`}
                        value={c.status}
                        disabled={mudando === c.id}
                        onChange={(e) => mudarStatus(c, e.target.value)}
                        className="mt-2 h-8 max-w-[170px] w-full rounded-lg border px-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]"
                        style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
                      >
                        {CED_STATUS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                      </select>
                    </div>
                    <ActionMenu
                      label={`Ações de ${c.titulo}`}
                      items={[
                        { icon: 'pencil', label: 'Editar', onClick: () => abrirForm({ tipo: 'editar', pub: c }) },
                        { icon: 'trash', label: 'Excluir', tone: 'danger', onClick: () => setExcluir(c) },
                      ]}
                    />
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>

      <ExcluirDialog tipo={excluir ? 'publicacao' : null} nome={excluir?.titulo} loading={excluindo} onClose={() => setExcluir(null)} onConfirm={confirmarExclusao} />
    </div>
  )
}
