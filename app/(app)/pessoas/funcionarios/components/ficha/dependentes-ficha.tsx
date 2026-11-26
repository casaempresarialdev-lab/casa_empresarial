'use client'

import { useEffect, useState } from 'react'
import { Icon } from '@/components/ui/icon'
import { FileViewer, triggerDownload, type ViewerFile } from '@/components/ui/file-viewer'
import { toast } from '@/lib/toast'
import { ROTULO_DOC_DEPENDENTE, docsDoDependente, idade, rotuloParentesco, type DocDependenteKey } from '@/lib/dependentes'
import type { DependenteGravado } from '@/lib/dependentes-salvar'
import { getDependenteDocUrlAction, listarDependentesAction } from '../../actions-dependentes'
import { fmtDate, maskCpf, tipoPorCaminho } from './ficha-config'

// Dependentes na ficha do funcionário (somente leitura): informados na admissão, com os documentos de cada um.
// Para alterar, use "Preencher no painel" na ficha da admissão.
export function DependentesFicha({ employeeId }: { employeeId: string }) {
  const [deps, setDeps] = useState<DependenteGravado[] | null>(null)
  const [ver, setVer] = useState<(ViewerFile & { dep: string; key: DocDependenteKey }) | null>(null)
  const [baixando, setBaixando] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    listarDependentesAction(employeeId).then((r) => { if (ativo) setDeps(r.dependentes ?? []) })
    return () => { ativo = false }
  }, [employeeId])

  async function baixar(f: ViewerFile) {
    if (!ver) return
    setBaixando(f.id)
    const r = await getDependenteDocUrlAction(employeeId, ver.dep, ver.key, f.nome)
    setBaixando(null)
    if (r.error || !r.url) { toast.error(r.error ?? 'Não foi possível baixar o arquivo.'); return }
    triggerDownload(r.url, f.nome)
  }

  if (deps === null) return <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Carregando dependentes…</p>
  if (deps.length === 0) return <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Nenhum dependente informado.</p>

  return (
    <>
      <ul className="flex flex-col gap-3">
        {deps.map((d) => {
          const anos = d.nascimento ? idade(d.nascimento) : null
          const exigidos = docsDoDependente({ parentesco: d.parentesco, nascimento: d.nascimento ?? '', invalido: d.invalido })
          const faltando = exigidos.filter((x) => x.obrigatorio && !d.documentos[x.key]).map((x) => x.label)
          return (
            <li key={d.id} className="rounded-xl border p-4 flex flex-col gap-3" style={{ borderColor: 'var(--color-card-border)' }}>
              <div>
                <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>{d.nome}</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
                  {[rotuloParentesco(d.parentesco), anos !== null ? `${anos} ${anos === 1 ? 'ano' : 'anos'} (${fmtDate(d.nascimento)})` : null, d.cpf ? `CPF ${maskCpf(d.cpf)}` : null, d.invalido ? 'Inválido ou incapaz' : null].filter(Boolean).join(' · ')}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {Object.entries(d.documentos).map(([key, doc]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setVer({ id: `${d.id}:${key}`, dep: d.id, key: key as DocDependenteKey, titulo: `${ROTULO_DOC_DEPENDENTE[key as DocDependenteKey] ?? key} — ${d.nome}`, nome: doc!.nome, tipo: tipoPorCaminho(doc!.path) })}
                    className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--color-brand-light)]"
                    style={{ borderColor: 'var(--color-brand)', color: 'var(--color-brand)' }}
                  >
                    <Icon name="eye" size={14} /> {ROTULO_DOC_DEPENDENTE[key as DocDependenteKey] ?? key}
                  </button>
                ))}
              </div>
              {faltando.length > 0 && <p className="text-xs" style={{ color: '#B45309' }}>Faltando: {faltando.join(', ')}.</p>}
            </li>
          )
        })}
      </ul>

      <FileViewer
        file={ver}
        getUrl={() => (ver ? getDependenteDocUrlAction(employeeId, ver.dep, ver.key) : Promise.resolve({ error: 'Arquivo não encontrado.' }))}
        onClose={() => setVer(null)}
        onDownload={baixar}
        downloading={!!ver && baixando === ver.id}
      />
    </>
  )
}
