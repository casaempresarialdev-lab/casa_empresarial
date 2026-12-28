'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { ActionMenu } from '@/components/ui/action-menu'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { TABLE_HEAD_STYLE, TABLE_WRAPPER_CLASS, TH_CLASS, ROW_CLASS, ROW_STYLE } from '@/components/ui/table-styles'
import { toast } from '@/lib/toast'
import { mesCurto, numeroBr, redeCed } from '@/lib/marketing/calendario'
import { excluirRegistroRedeAction } from '../actions'
import type { RegistroRede } from '../queries'
import { ExcluirDialog, IconeRede } from './ced-ui'
import { FormRegistro } from './formularios'

// Página da rede (protótipo): Voltar, "Novo registro", os números do último mês comparados com o
// anterior e o histórico por mês com Editar e Excluir. Abre como página, não como pop-up (PDF item 2).

const fieldLabel: React.CSSProperties = { color: 'var(--color-text-muted)', fontSize: '0.7rem', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 2, display: 'block' }

const NUMEROS: [string, keyof Pick<RegistroRede, 'seguidores' | 'alcance' | 'engajamento' | 'comentarios' | 'curtidas'>][] = [
  ['Seguidores', 'seguidores'], ['Alcance', 'alcance'], ['Engajamento', 'engajamento'], ['Comentários', 'comentarios'], ['Curtidas', 'curtidas'],
]

function diferenca(a: number | null, b: number | null | undefined) {
  if (b === undefined) return 'Sem mês anterior'
  const d = (a ?? 0) - (b ?? 0)
  return `${d >= 0 ? '+' : '−'}${Math.abs(d).toLocaleString('pt-BR')} vs mês anterior`
}

type Form = null | { tipo: 'novo' } | { tipo: 'editar'; registro: RegistroRede }

interface Props {
  rede: string
  registros: RegistroRede[]
  companyId: string
}

export function RedePage({ rede, registros, companyId }: Props) {
  const router = useRouter()
  const [form, setForm] = useState<Form>(null)
  const [excluir, setExcluir] = useState<RegistroRede | null>(null)
  const [excluindo, setExcluindo] = useState(false)
  const nome = redeCed(rede) ?? rede
  const voltar = '/marketing/calendario?aba=redes'
  const [atual, anterior] = registros

  const abrirForm = (f: Form) => { setForm(f); window.scrollTo({ top: 0, behavior: 'smooth' }) }

  function salvo(r: string) {
    setForm(null)
    if (r !== rede) router.push(`/marketing/calendario/redes/${r}`)
    router.refresh()
  }

  async function confirmarExclusao() {
    if (!excluir) return
    setExcluindo(true)
    const r = await excluirRegistroRedeAction(companyId, excluir.id)
    setExcluindo(false)
    if ('error' in r) { toast.error(r.error); return }
    toast('Registro excluído.')
    setExcluir(null)
    if (registros.length === 1) router.push(voltar)
    router.refresh()
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-6">
        <div className="flex items-center gap-2 min-w-0">
          <button type="button" onClick={() => router.push(voltar)} className="p-2 rounded-lg hover:bg-gray-100 transition-colors" style={{ color: 'var(--color-text-muted)' }} aria-label="Voltar para Calendário Editorial">
            <Icon name="chevron-left" size={18} />
          </button>
          <IconeRede rede={rede} size={28} />
          <div className="min-w-0">
            <h1 className="text-3xl font-extrabold animate-enter truncate" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>{nome}</h1>
            {atual && <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Último registro: {mesCurto(atual.mes)}</p>}
          </div>
        </div>
        <Breadcrumb current={nome} segmentLabels={{ redes: 'Redes sociais' }} />
      </div>

      <div className="flex justify-end mb-4">
        <Button type="button" variant="secondary" size="sm" onClick={() => abrirForm({ tipo: 'novo' })}>Novo registro</Button>
      </div>

      {form?.tipo === 'novo' && <FormRegistro key="novo" companyId={companyId} redeInicial={rede} onSalvo={salvo} onCancel={() => setForm(null)} />}
      {form?.tipo === 'editar' && <FormRegistro key={form.registro.id} companyId={companyId} registro={form.registro} onSalvo={salvo} onCancel={() => setForm(null)} />}

      <div className="space-y-4">
        {atual && (
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {NUMEROS.map(([label, k]) => (
              <div key={k} className="app-card p-4">
                <span style={fieldLabel}>{label}</span>
                <span className="text-xl font-bold" style={{ color: 'var(--color-text-primary)' }}>{numeroBr(atual[k])}</span>
                <span className="block text-xs mt-0.5" style={{ color: 'var(--color-text-muted)' }}>{diferenca(atual[k], anterior ? anterior[k] : undefined)}</span>
              </div>
            ))}
          </div>
        )}

        <div className="app-card p-5">
          <h2 className="text-lg font-bold mb-3" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>Histórico por mês</h2>
          <div className={TABLE_WRAPPER_CLASS}>
            <table className="w-full text-sm">
              <thead style={TABLE_HEAD_STYLE}>
                <tr>
                  <th className={TH_CLASS}>Mês</th>
                  {NUMEROS.map(([label]) => <th key={label} className={`${TH_CLASS} text-right`}>{label}</th>)}
                  <th className={TH_CLASS}><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {registros.map((r) => (
                  <tr key={r.id} className={ROW_CLASS} style={ROW_STYLE}>
                    <td className="px-4 py-3 whitespace-nowrap font-medium" style={{ color: 'var(--color-text-primary)' }}>{mesCurto(r.mes)}</td>
                    {NUMEROS.map(([, k]) => <td key={k} className="px-4 py-3 text-right">{numeroBr(r[k])}</td>)}
                    <td className="px-2 py-3 text-right">
                      <ActionMenu
                        label={`Ações de ${nome} ${mesCurto(r.mes)}`}
                        items={[
                          { icon: 'pencil', label: 'Editar', onClick: () => abrirForm({ tipo: 'editar', registro: r }) },
                          { icon: 'trash', label: 'Excluir', tone: 'danger', onClick: () => setExcluir(r) },
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <ExcluirDialog tipo={excluir ? 'registro' : null} nome={excluir ? `${nome} · ${mesCurto(excluir.mes)}` : undefined} loading={excluindo} onClose={() => setExcluir(null)} onConfirm={confirmarExclusao} />
    </div>
  )
}
