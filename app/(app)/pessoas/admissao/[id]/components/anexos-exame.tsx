'use client'

import { Icon } from '@/components/ui/icon'
import { FileDropZone } from '@/components/ui/file-drop-zone'
import { toast } from '@/lib/toast'
import type { ExameInput } from '@/lib/validations/admissao'
import type { Clinica, Exame } from '../../queries'

/** Mesmos limites do servidor (lib/exame-encaminhamento.ts) */
const MAX_BYTES = 4 * 1024 * 1024
const MAX_ANEXOS = 5

export type GuiaPadrao = { nome: string | null } | null

/** Guia padrão que vai com o encaminhamento: a da clínica ou, sem ela, a geral da empresa */
export function guiaDaClinica(clinica: Clinica | undefined, geral: { path: string | null; nome: string | null }): GuiaPadrao {
  if (clinica?.guia_path) return { nome: clinica.guia_nome }
  if (geral.path) return { nome: geral.nome }
  return null
}

/** Formulário do encaminhamento para o servidor: campos, guia padrão e anexos */
export function formDataExame(d: ExameInput, enviarGuia: boolean, arquivos: File[]) {
  const fd = new FormData()
  fd.set('clinic_id', d.clinic_id)
  fd.set('data', d.data)
  fd.set('hora', d.hora)
  fd.set('orientacoes', d.orientacoes)
  fd.set('enviar_guia', String(enviarGuia))
  for (const f of arquivos) fd.append('anexos', f)
  return fd
}

// Guia padrão (enviar ou não) e documentos para mandar no lugar dela ou junto
export function CamposAnexosExame({ guia, enviarGuia, onEnviarGuia, arquivos, onArquivos, clinicaEscolhida }: {
  guia: GuiaPadrao
  enviarGuia: boolean
  onEnviarGuia: (v: boolean) => void
  arquivos: File[]
  onArquivos: (f: File[]) => void
  clinicaEscolhida: boolean
}) {
  function adicionar(novos: File[]) {
    const lista = [...arquivos, ...novos]
    if (lista.length > MAX_ANEXOS) toast.error(`Anexe até ${MAX_ANEXOS} documentos.`)
    onArquivos(lista.slice(0, MAX_ANEXOS))
  }

  return (
    <div className="flex flex-col gap-3">
      {clinicaEscolhida && (guia ? (
        <label className="flex items-start gap-2.5 text-sm cursor-pointer" style={{ color: 'var(--color-text-secondary)' }}>
          <input type="checkbox" className="mt-0.5 w-4 h-4 shrink-0" style={{ accentColor: 'var(--color-brand)' }} checked={enviarGuia} onChange={(e) => onEnviarGuia(e.target.checked)} />
          <span>
            <span className="font-medium">Enviar a guia padrão da clínica</span>
            {guia.nome && <span className="block text-xs mt-0.5" style={{ color: 'var(--color-text-muted)' }}>{guia.nome}</span>}
          </span>
        </label>
      ) : (
        <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Esta clínica não tem guia padrão cadastrada. Se precisar, anexe o documento abaixo.</p>
      ))}

      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>Documentos para enviar</span>
        <FileDropZone onFiles={adicionar} maxBytes={MAX_BYTES} accept=".pdf,.jpg,.jpeg,.png" hint={guia ? 'No lugar da guia padrão ou junto com ela · PDF, JPG ou PNG' : 'PDF, JPG ou PNG'} />
        {arquivos.length > 0 && (
          <ul className="flex flex-col gap-1.5">
            {arquivos.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm" style={{ borderColor: 'var(--color-card-border)', backgroundColor: '#fff' }}>
                <Icon name="file" size={16} />
                <span className="flex-1 min-w-0 truncate" style={{ color: 'var(--color-text-primary)' }}>{f.name}</span>
                <span className="text-xs shrink-0" style={{ color: 'var(--color-text-muted)' }}>{(f.size / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB</span>
                <button type="button" onClick={() => onArquivos(arquivos.filter((_, j) => j !== i))} className="text-xs font-semibold hover:underline shrink-0" style={{ color: 'var(--color-error)' }}>Remover</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

// No histórico do encaminhamento: o que foi junto
export function AnexosEnviados({ exame, onAbrir }: { exame: Exame; onAbrir: (indice: number) => void }) {
  const anexos = exame.anexos ?? []
  if (!anexos.length && exame.enviar_guia !== false) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {exame.enviar_guia === false && <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Sem a guia padrão.</span>}
      {anexos.map((a, i) => (
        <button
          key={a.path}
          type="button"
          onClick={() => onAbrir(i)}
          className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium hover:bg-[var(--color-brand-light)]"
          style={{ borderColor: 'var(--color-brand)', color: 'var(--color-brand)' }}
        >
          <Icon name="file" size={12} /> {a.nome}
        </button>
      ))}
    </div>
  )
}
