'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { AddButton } from '@/components/ui/add-button'
import { ActionMenu } from '@/components/ui/action-menu'
import { TABLE_HEAD_STYLE, TABLE_WRAPPER_CLASS, TH_CLASS, ROW_CLASS, ROW_STYLE } from '@/components/ui/table-styles'
import { toast } from '@/lib/toast'
import { dataBr, numeroBr } from '@/lib/marketing/calendario'
import { excluirIdeiaAction } from '../actions'
import type { IdeiaMarketing } from '../queries'
import { ExcluirDialog, SeloStatus } from './ced-ui'
import { FormIdeia, FormPublicacao, inicialAgendar, inicialDuplicar } from './formularios'

// Aba Ideias (protótipo): pautas sem data, numa tabela. O ⋮ tem Abrir ficha, Duplicar, Agendar,
// Editar e Excluir. A ficha abre numa página própria (/marketing/calendario/ideias/[id]).

type Form = null | { tipo: 'nova' } | { tipo: 'editar'; ideia: IdeiaMarketing } | { tipo: 'duplicar'; ideia: IdeiaMarketing } | { tipo: 'agendar'; ideia: IdeiaMarketing }

interface Props {
  ideias: IdeiaMarketing[]
  companyId: string
  onAgendada: (dia: string) => void
}

export function AbaIdeias({ ideias, companyId, onAgendada }: Props) {
  const router = useRouter()
  const [form, setForm] = useState<Form>(null)
  const [excluir, setExcluir] = useState<IdeiaMarketing | null>(null)
  const [excluindo, setExcluindo] = useState(false)

  const abrirForm = (f: Form) => { setForm(f); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const fechar = () => setForm(null)
  const abrirFicha = (i: IdeiaMarketing) => router.push(`/marketing/calendario/ideias/${i.id}`)

  async function confirmarExclusao() {
    if (!excluir) return
    setExcluindo(true)
    const r = await excluirIdeiaAction(companyId, excluir.id)
    setExcluindo(false)
    if ('error' in r) { toast.error(r.error); return }
    toast('Ideia excluída.')
    setExcluir(null)
    router.refresh()
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>{ideias.length} {ideias.length === 1 ? 'ideia' : 'ideias'}</p>
        <AddButton onClick={() => abrirForm({ tipo: 'nova' })} label="Nova ideia" />
      </div>

      {form?.tipo === 'nova' && (
        <FormIdeia key="nova" companyId={companyId} onSalvo={() => { setForm(null); router.refresh() }} onCancel={fechar} />
      )}
      {form?.tipo === 'editar' && (
        <FormIdeia key={`e${form.ideia.id}`} companyId={companyId} ideia={form.ideia} onSalvo={() => { setForm(null); router.refresh() }} onCancel={fechar} />
      )}
      {form?.tipo === 'duplicar' && (
        <FormIdeia key={`d${form.ideia.id}`} companyId={companyId} inicial={inicialDuplicar(form.ideia)} onSalvo={() => { setForm(null); router.refresh() }} onCancel={fechar} />
      )}
      {form?.tipo === 'agendar' && (
        <FormPublicacao key={`a${form.ideia.id}`} companyId={companyId} ideiaId={form.ideia.id} inicial={inicialAgendar(form.ideia)}
          onSalvo={(d) => { setForm(null); router.refresh(); onAgendada(d.slice(0, 10)) }} onCancel={fechar} />
      )}

      <div className="app-card p-5">
        {ideias.length === 0 ? (
          <div className="py-10 text-center">
            <p className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>Nenhuma ideia</p>
            <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Anote pautas soltas aqui e agende quando tiver data.</p>
          </div>
        ) : (
          <div className={TABLE_WRAPPER_CLASS}>
            <table className="w-full text-sm">
              <thead style={TABLE_HEAD_STYLE}>
                <tr>
                  <th className={TH_CLASS}>Tema</th>
                  <th className={TH_CLASS}>Status</th>
                  <th className={TH_CLASS}>Data</th>
                  <th className={TH_CLASS}>Dia</th>
                  <th className={`${TH_CLASS} text-right`}>Visualizações</th>
                  <th className={TH_CLASS}><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {ideias.map((i) => (
                  <tr key={i.id} className={`${ROW_CLASS} cursor-pointer`} style={ROW_STYLE} onClick={() => abrirFicha(i)}>
                    <td className="px-4 py-3 font-medium" style={{ color: 'var(--color-text-primary)' }}>{i.titulo}</td>
                    <td className="px-4 py-3"><SeloStatus status={i.status} /></td>
                    <td className="px-4 py-3 whitespace-nowrap">{dataBr(i.data) ?? '—'}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{i.dia_semana ?? '—'}</td>
                    <td className="px-4 py-3 text-right">{numeroBr(i.visualizacoes)}</td>
                    <td className="px-2 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <ActionMenu
                        label={`Ações de ${i.titulo}`}
                        items={[
                          { icon: 'eye', label: 'Abrir ficha', onClick: () => abrirFicha(i) },
                          { icon: 'file', label: 'Duplicar', onClick: () => abrirForm({ tipo: 'duplicar', ideia: i }) },
                          { icon: 'calendar', label: 'Agendar', onClick: () => abrirForm({ tipo: 'agendar', ideia: i }) },
                          { icon: 'pencil', label: 'Editar', onClick: () => abrirForm({ tipo: 'editar', ideia: i }) },
                          { icon: 'trash', label: 'Excluir', tone: 'danger', onClick: () => setExcluir(i) },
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

      <ExcluirDialog tipo={excluir ? 'ideia' : null} nome={excluir?.titulo} loading={excluindo} onClose={() => setExcluir(null)} onConfirm={confirmarExclusao} />
    </div>
  )
}
