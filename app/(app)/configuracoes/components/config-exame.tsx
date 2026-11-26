'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { toast } from '@/lib/toast'
import { GUIA_MAX_BYTES, GUIA_TIPOS } from '@/lib/validations/admissao'
import { getGuiaUrlAction, salvarGuiaGeralAction } from '../actions'

export const ACEITA_GUIA = '.pdf,.jpg,.jpeg,.png'

/** Arquivo inválido: avisa e devolve null */
export function conferirGuia(file: File | undefined) {
  if (!file) return null
  if (!GUIA_TIPOS.includes(file.type)) { toast.error('A guia precisa ser PDF, JPG ou PNG.'); return null }
  if (file.size > GUIA_MAX_BYTES) { toast.error('A guia pode ter até 4 MB.'); return null }
  return file
}

export function useAbrirGuia(companyId: string) {
  return async (path: string) => {
    const r = await getGuiaUrlAction(companyId, path)
    if (!('url' in r) || !r.url) { toast.error(('error' in r && r.error) || 'Não foi possível abrir a guia.'); return }
    window.open(r.url, '_blank', 'noopener')
  }
}

/** Nome do arquivo com "Abrir" (quando já enviado) */
export function ArquivoGuia({ nome, onAbrir, onRemover }: { nome: string; onAbrir?: () => void; onRemover?: () => void }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm min-w-0" style={{ borderColor: 'var(--color-card-border)', backgroundColor: '#fff' }}>
      <span style={{ color: 'var(--color-brand)' }}><Icon name="file" size={16} /></span>
      <span className="truncate flex-1 min-w-0" style={{ color: 'var(--color-text-primary)' }}>{nome}</span>
      {onAbrir && <Button type="button" variant="ghost" size="sm" onClick={onAbrir}>Abrir</Button>}
      {onRemover && <Button type="button" variant="ghost" size="sm" onClick={onRemover} style={{ color: '#B91C1C' }}>Remover</Button>}
    </div>
  )
}

// Exame admissional nas Configurações: só a guia geral (grava na hora, à parte do "Salvar").
// As clínicas são cadastradas em Pessoas → Segurança e Saúde → Clínicas parceiras.
export function ConfigExame({ companyId, clinicas, guiaGeral }: {
  companyId: string
  /** Quantas clínicas parceiras estão cadastradas */
  clinicas: number
  guiaGeral: { path: string; nome: string } | null
}) {
  const router = useRouter()
  const abrirGuia = useAbrirGuia(companyId)
  const geralRef = useRef<HTMLInputElement>(null)
  const [ocupado, setOcupado] = useState(false)

  async function enviarGuiaGeral(file: File | null) {
    const fd = new FormData()
    if (file) fd.append('guia', file)
    setOcupado(true)
    const r = await toast.promise(salvarGuiaGeralAction(companyId, fd), {
      loading: file ? 'Enviando a guia…' : 'Removendo a guia…',
      success: file ? 'Guia geral salva.' : 'Guia geral removida.',
      error: 'Não foi possível salvar a guia.',
    })
    setOcupado(false)
    if (!('error' in r)) router.refresh()
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Clínicas: cadastro em Segurança e Saúde */}
      <p className="text-sm rounded-lg border px-4 py-3" style={{ borderColor: 'var(--color-card-border)', color: 'var(--color-text-secondary)' }}>
        {clinicas ? `${clinicas} ${clinicas === 1 ? 'clínica parceira cadastrada' : 'clínicas parceiras cadastradas'}.` : 'Nenhuma clínica parceira cadastrada.'}{' '}
        O cadastro fica em{' '}
        <Link href="/pessoas/seguranca-saude?aba=clinicas" className="font-semibold hover:underline" style={{ color: 'var(--color-brand)' }}>Segurança e Saúde → Clínicas parceiras</Link>.
      </p>

      {/* Guia geral */}
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>Guia geral de encaminhamento</span>
        <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
          Vai anexada ao e-mail do candidato quando a clínica escolhida não tem guia própria. PDF, JPG ou PNG, até 4 MB.
        </p>
        {guiaGeral ? (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex-1 min-w-[220px]">
              <ArquivoGuia nome={guiaGeral.nome} onAbrir={() => abrirGuia(guiaGeral.path)} onRemover={() => enviarGuiaGeral(null)} />
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={() => geralRef.current?.click()} disabled={ocupado}>Trocar arquivo</Button>
          </div>
        ) : (
          <div>
            <Button type="button" variant="secondary" size="sm" onClick={() => geralRef.current?.click()} loading={ocupado}>Enviar guia geral</Button>
          </div>
        )}
        <input
          ref={geralRef}
          type="file"
          accept={ACEITA_GUIA}
          className="hidden"
          onChange={(e) => { const f = conferirGuia(e.target.files?.[0]); e.target.value = ''; if (f) enviarGuiaGeral(f) }}
        />
      </div>
    </div>
  )
}
