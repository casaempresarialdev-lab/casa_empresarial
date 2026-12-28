'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { dataBr, hojeIso } from '@/lib/marketing/calendario'
import { diasEntre, limitar, numeroPl, progressoPlano, QUADRO_SWOT, statusPlano, type Plano } from '@/lib/marketing/planejamento'
import { FormPlano } from './form-plano'
import { SeloPlano } from './pl-ui'

// Página do plano (protótipo, "Visualizar"): números do topo, barras da meta e do tempo com a frase
// de ritmo, e os cards Por que e o quê, Plano de ação, Responsável e prazos, Classificação e alerta e Observações.

const fieldLabel: React.CSSProperties = { color: 'var(--color-text-muted)', fontSize: '0.75rem', fontWeight: 500, display: 'block', marginBottom: 2 }
const voltar = '/marketing/planejamento'
const dias = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`

function Card({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="app-card p-5">
      <h2 className="font-bold mb-3" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{titulo}</h2>
      {children}
    </section>
  )
}

function Linhas({ itens }: { itens: [string, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[minmax(110px,170px)_1fr] gap-x-4 gap-y-2 text-sm">
      {itens.map(([k, v]) => (
        <div key={k} className="contents">
          <dt style={{ color: 'var(--color-text-muted)' }}>{k}</dt>
          <dd style={{ color: 'var(--color-text-primary)' }}>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function Texto({ v }: { v: string | null }) {
  return v
    ? <p className="text-sm whitespace-pre-line" style={{ color: 'var(--color-text-primary)' }}>{v}</p>
    : <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Não informado</p>
}

/** Trilho com o marcador "Hoje", como no protótipo; vermelho quando o prazo passou */
function Trilho({ pct, rotulo, atrasado, aria }: { pct: number; rotulo: string; atrasado?: boolean; aria?: string }) {
  const cor = atrasado ? '#B91C1C' : 'var(--color-brand)'
  const p = limitar(pct)
  return (
    <div className="relative pt-7 pb-1" {...(aria ? { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': p, 'aria-label': aria } : {})}>
      <span className="absolute top-0 -translate-x-1/2 px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap"
        style={{ left: `${Math.min(88, Math.max(12, p))}%`, backgroundColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}>{rotulo}</span>
      <div className="relative h-2 rounded-full" style={{ backgroundColor: 'var(--color-bg-surface)' }}>
        <div className="h-full rounded-full" style={{ width: `${p}%`, backgroundColor: cor }} />
        <span className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-4 w-4 rounded-full border-[3px] bg-white" style={{ left: `${p}%`, borderColor: atrasado ? cor : 'var(--color-text-primary)' }} />
      </div>
    </div>
  )
}

function Escala({ esq, dir }: { esq: React.ReactNode; dir: React.ReactNode }) {
  return <div className="flex justify-between text-xs mt-1" style={{ color: 'var(--color-text-muted)' }}><span>{esq}</span><span>{dir}</span></div>
}

export function PlanoPage({ plano: p, companyId, responsaveis }: { plano: Plano; companyId: string; responsaveis: string[] }) {
  const router = useRouter()
  const [editando, setEditando] = useState(false)

  const hj = hojeIso()
  const st = statusPlano(p, hj)
  const pg = progressoPlano(p)
  const ini = p.inicio, pz = p.prazo
  const temTempo = !!(ini && pz && pz > ini)
  const tp = temTempo ? limitar(Math.round((diasEntre(ini!, hj) / diasEntre(ini!, pz!)) * 100)) : null
  const encerrado = st === 'Concluído' || st === 'Cancelado'
  const atrasado = st === 'Atrasado'

  const tempoTxt = !temTempo ? 'Informe o início e o prazo'
    : encerrado ? `Plano ${st.toLowerCase()}`
    : pz! < hj ? `Prazo passou há ${dias(diasEntre(pz!, hj))}`
    : hj < ini! ? `Começa em ${dias(diasEntre(hj, ini!))}`
    : `Faltam ${dias(diasEntre(hj, pz!))}`

  let ritmo = ''
  if (encerrado) ritmo = st === 'Concluído' ? 'Plano concluído.' : 'Plano cancelado.'
  else if (pg != null && tp != null) {
    const d = pg - tp
    ritmo = d >= 10 ? `Adiantado: o progresso (${pg}%) está à frente do tempo usado (${tp}%).`
      : d <= -10 ? `Atrás do tempo: o progresso (${pg}%) está abaixo do tempo usado (${tp}%). Vale revisar o plano de ação.`
      : `No ritmo: o progresso (${pg}%) acompanha o tempo usado (${tp}%).`
  }

  const nf = (v: string | null) => v || 'Não informado'
  const subtitulo = [p.area, p.responsavel ? `Responsável: ${p.responsavel}` : ''].filter(Boolean).join(' · ')

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-6">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Planejamento Estratégico</h1>
        <Breadcrumb current={p.tema} />
      </div>

      <button type="button" onClick={() => router.push(voltar)} className="inline-flex items-center gap-1 text-sm mb-3 hover:underline" style={{ color: 'var(--color-text-secondary)' }}>
        <Icon name="chevron-left" size={14} /> Voltar para <b>Planejamento Estratégico</b>
      </button>

      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h2 className="text-2xl font-extrabold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{p.tema}</h2>
          {subtitulo && <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>{subtitulo}</p>}
          <div className="flex flex-wrap gap-1.5 mt-2">
            <SeloPlano texto={st} status={st} />
            {p.prioridade && <SeloPlano texto={`Prioridade ${p.prioridade.toLowerCase()}`} />}
            {p.objetivo && <SeloPlano texto={p.objetivo} />}
          </div>
        </div>
        <div>
          <Button type="button" variant="secondary" onClick={() => { setEditando(true); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>Editar</Button>
        </div>
      </div>

      {editando && (
        <FormPlano companyId={companyId} plano={p} responsaveis={responsaveis} onSalvo={() => { setEditando(false); router.refresh() }} onCancel={() => setEditando(false)} />
      )}

      <div className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {([['Progresso', pg == null ? '—' : `${pg}%`], ['Valor atual', numeroPl(p.valor_atual)], ['Valor-alvo', numeroPl(p.valor_alvo)], ['Prazo', dataBr(pz) ?? '—']] as const).map(([k, v]) => (
            <div key={k} className="app-card p-4">
              <span style={fieldLabel}>{k}</span>
              <span className="text-xl font-bold" style={{ color: 'var(--color-text-primary)' }}>{v}</span>
            </div>
          ))}
        </div>

        <Card titulo="Onde estou e para onde vou">
          <div className="flex flex-col gap-5">
            <div>
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <b style={{ color: 'var(--color-text-primary)' }}>{p.indicador || 'Indicador não informado'}</b>
                <span style={{ color: 'var(--color-text-muted)' }}>{pg != null ? `${pg}% da meta` : 'Informe o valor atual e o valor-alvo (e o inicial, se a meta for reduzir)'}</span>
              </div>
              {pg != null && <>
                <Trilho pct={pg} rotulo={`Hoje: ${numeroPl(p.valor_atual)}`} aria="Progresso da meta" />
                <Escala esq={p.valor_inicial != null ? <>Ponto de partida: <b>{numeroPl(p.valor_inicial)}</b></> : '0'} dir={<>Meta: <b>{numeroPl(p.valor_alvo)}</b></>} />
              </>}
            </div>
            <div>
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <b style={{ color: 'var(--color-text-primary)' }}>Tempo do plano</b>
                <span style={{ color: 'var(--color-text-muted)' }}>{tempoTxt}</span>
              </div>
              {tp != null && <>
                <Trilho pct={tp} rotulo="Hoje" atrasado={atrasado} />
                <Escala esq={<>Início: <b>{dataBr(ini)}</b></>} dir={<>Prazo: <b>{dataBr(pz)}</b></>} />
              </>}
            </div>
            {ritmo && <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{ritmo}</p>}
          </div>
        </Card>

        <Card titulo="Por que e o quê">
          <Linhas itens={[
            ['Motivo', nf(p.motivo)], ['Meta', nf(p.meta)], ['Indicador', nf(p.indicador)],
            ['Valor inicial', p.valor_inicial == null ? 'Não informado (conta a partir de 0)' : numeroPl(p.valor_inicial)],
          ]} />
        </Card>

        <Card titulo="Plano de ação"><Texto v={p.plano_acao} /></Card>

        <Card titulo="Responsável e prazos">
          <Linhas itens={[
            ['Responsável', nf(p.responsavel)], ['Início', dataBr(ini) ?? 'Não informado'], ['Prazo', dataBr(pz) ?? 'Não informado'],
            ['Frequência de revisão', nf(p.frequencia)], ['Prioridade', nf(p.prioridade)],
          ]} />
        </Card>

        <Card titulo="Classificação e alerta">
          <Linhas itens={[
            ['Área', nf(p.area)],
            ['Objetivo', p.objetivo ? `${p.objetivo} · aparece em ${QUADRO_SWOT[p.objetivo]} na Matriz SWOT` : 'Não informado'],
            ['Ir para Alerta', p.ir_para_alerta ? 'Sim: aparece em Principais alertas' : 'Não'],
          ]} />
        </Card>

        <Card titulo="Observações"><Texto v={p.observacoes} /></Card>
      </div>
    </div>
  )
}
