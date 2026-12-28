'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { AddButton } from '@/components/ui/add-button'
import { ActionMenu } from '@/components/ui/action-menu'
import { Select } from '@/components/ui/select'
import { TABLE_HEAD_STYLE, TABLE_WRAPPER_CLASS, TH_CLASS, ROW_CLASS, ROW_STYLE } from '@/components/ui/table-styles'
import { dataBr, hojeIso } from '@/lib/marketing/calendario'
import { PL_STATUS, progressoPlano, statusPlano, type Plano, type StatusPlano } from '@/lib/marketing/planejamento'
import { FormPlano } from './form-plano'
import { BarraProgresso, ExcluirPlano, SeloPlano } from './pl-ui'

// Planejamento Estratégico (protótipo): lista com busca, filtro de status e ⋮ Visualizar, Editar e Excluir.
// O formulário abre num card no topo; Visualizar abre a página do plano.

const semAcento = (t: string | null | undefined) => (t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function PlanejamentoClient({ planos, companyId, responsaveis, novo }: { planos: Plano[]; companyId: string; responsaveis: string[]; novo: boolean }) {
  const router = useRouter()
  const [form, setForm] = useState<null | 'novo' | Plano>(novo ? 'novo' : null)
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<'' | StatusPlano>('')
  const [excluir, setExcluir] = useState<Plano | null>(null)

  const hoje = hojeIso()
  const q = semAcento(busca)
  const linhas = planos
    .map((p) => ({ p, st: statusPlano(p, hoje) }))
    .filter(({ p, st }) => (!filtro || st === filtro) && (!q || [p.tema, p.area, p.motivo, p.meta, p.indicador, p.plano_acao, p.responsavel, p.prioridade, p.objetivo, p.observacoes, st].some((v) => semAcento(v).includes(q))))

  const abrir = (f: null | 'novo' | Plano) => { setForm(f); if (f) window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const ver = (p: Plano) => router.push(`/marketing/planejamento/${p.id}`)

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Planejamento Estratégico</h1>
        <Breadcrumb />
      </div>

      {form && (
        <FormPlano key={form === 'novo' ? 'novo' : form.id} companyId={companyId} plano={form === 'novo' ? null : form} responsaveis={responsaveis}
          onSalvo={() => { setForm(null); router.refresh() }} onCancel={() => setForm(null)} />
      )}

      <div className="app-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>{planos.length} {planos.length === 1 ? 'registro' : 'registros'}</p>
          <AddButton onClick={() => abrir('novo')} label="Novo plano" />
        </div>
        <div className="flex flex-wrap gap-3 mb-4">
          <input
            type="text" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Pesquisar nesta lista..." aria-label="Pesquisar nesta lista"
            className="h-10 flex-1 min-w-[200px] rounded-lg border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]"
            style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', backgroundColor: '#fff' }}
          />
          <div className="w-60">
            <Select id="pl-filtro" aria-label="Filtrar por status do plano" value={filtro} onChange={(e) => setFiltro(e.target.value as '' | StatusPlano)}
              options={[{ value: '', label: 'Status do plano: todos' }, ...PL_STATUS.map((s) => ({ value: s, label: s }))]} />
          </div>
        </div>

        {linhas.length === 0 ? (
          <div className="py-10 text-center">
            <p className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>{planos.length ? 'Nada encontrado' : 'Lista vazia'}</p>
            <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>{planos.length ? 'Nenhum registro com essa busca.' : 'Cadastre o primeiro registro desta lista.'}</p>
          </div>
        ) : (
          <div className={TABLE_WRAPPER_CLASS}>
            <table className="w-full text-sm">
              <thead style={TABLE_HEAD_STYLE}>
                <tr>
                  <th className={TH_CLASS}>Tema</th>
                  <th className={TH_CLASS}>Progresso</th>
                  <th className={TH_CLASS}>Prazo</th>
                  <th className={TH_CLASS}>Prioridade</th>
                  <th className={TH_CLASS}>Status do plano</th>
                  <th className={TH_CLASS}><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {linhas.map(({ p, st }) => (
                  <tr key={p.id} className={ROW_CLASS} style={ROW_STYLE}>
                    <td className="px-4 py-3 font-medium" style={{ color: 'var(--color-text-primary)' }}>{p.tema}</td>
                    <td className="px-4 py-3 whitespace-nowrap"><BarraProgresso valor={progressoPlano(p)} /></td>
                    <td className="px-4 py-3 whitespace-nowrap">{dataBr(p.prazo) ?? '—'}</td>
                    <td className="px-4 py-3">{p.prioridade ?? '—'}</td>
                    <td className="px-4 py-3"><SeloPlano texto={st} status={st} /></td>
                    <td className="px-2 py-3 text-right">
                      <ActionMenu label={`Ações de ${p.tema}`} items={[
                        { icon: 'eye', label: 'Visualizar', onClick: () => ver(p) },
                        { icon: 'pencil', label: 'Editar', onClick: () => abrir(p) },
                        { icon: 'trash', label: 'Excluir', tone: 'danger', onClick: () => setExcluir(p) },
                      ]} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ExcluirPlano plano={excluir} companyId={companyId} onClose={() => setExcluir(null)} onExcluido={() => { setExcluir(null); router.refresh() }} />
    </>
  )
}
