'use client'

import { useEffect, useRef, useState } from 'react'

export type OpcaoMulti = { value: string; label: string; detalhe?: string | null }

interface Props {
  label?: string
  placeholder?: string
  options: OpcaoMulti[]
  value: string[]
  onChange: (v: string[]) => void
  /** Texto quando a pesquisa não encontra ninguém */
  vazio?: string
}

// Campo de múltipla escolha: os escolhidos viram etiquetas; a lista abre abaixo, com pesquisa e "Marcar todos"
export function MultiSelect({ label, placeholder = 'Selecionar...', options, value, onChange, vazio = 'Nada encontrado.' }: Props) {
  const [aberto, setAberto] = useState(false)
  const [busca, setBusca] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const buscaRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!aberto) return
    const fora = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setAberto(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setAberto(false) } }
    document.addEventListener('mousedown', fora)
    document.addEventListener('keydown', esc, true)
    buscaRef.current?.focus()
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', esc, true) }
  }, [aberto])

  const marcados = new Set(value)
  const q = busca.trim().toLowerCase()
  const lista = options.filter((o) => !q || o.label.toLowerCase().includes(q) || (o.detalhe ?? '').toLowerCase().includes(q))
  const alternar = (v: string) => onChange(marcados.has(v) ? value.filter((x) => x !== v) : [...value, v])
  const todosDaLista = lista.length > 0 && lista.every((o) => marcados.has(o.value))
  const escolhidos = options.filter((o) => marcados.has(o.value))

  return (
    <div ref={ref} className="relative flex flex-col gap-1">
      {label && <span className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>{label}</span>}
      <div
        role="button"
        tabIndex={0}
        aria-haspopup="listbox"
        aria-expanded={aberto}
        onClick={() => setAberto((a) => !a)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setAberto((a) => !a) } }}
        className="min-h-10 w-full rounded-lg border px-2 py-1.5 flex flex-wrap items-center gap-1.5 cursor-pointer bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]"
        style={{ borderColor: aberto ? 'var(--color-brand)' : 'var(--color-bg-surface)' }}
      >
        {escolhidos.length === 0 && <span className="px-1 text-sm" style={{ color: 'var(--color-text-muted)' }}>{placeholder}</span>}
        {escolhidos.map((o) => (
          <span key={o.value} className="inline-flex items-center gap-1 rounded-full pl-2.5 pr-1 py-0.5 text-xs font-medium" style={{ backgroundColor: 'var(--color-brand-light)', color: 'var(--color-brand)' }}>
            {o.label}
            <button type="button" onClick={(e) => { e.stopPropagation(); alternar(o.value) }} aria-label={`Tirar ${o.label}`} className="w-4 h-4 rounded-full flex items-center justify-center hover:bg-white/70">×</button>
          </span>
        ))}
        <span className="ml-auto pr-1 shrink-0" style={{ color: 'var(--color-text-muted)', transform: aberto ? 'rotate(180deg)' : undefined, transition: 'transform 150ms' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
        </span>
      </div>

      {aberto && (
        <div className="absolute left-0 right-0 top-full mt-1 z-50 rounded-xl border bg-white shadow-lg p-1.5 flex flex-col gap-1" style={{ borderColor: 'var(--color-card-border)' }}>
          <div className="flex items-center gap-2 px-2 h-9 rounded-lg border" style={{ borderColor: 'var(--color-card-border)' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--color-text-muted)' }} aria-hidden="true"><circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
            <input ref={buscaRef} value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Pesquisar..." className="flex-1 min-w-0 text-sm outline-none bg-transparent" style={{ color: 'var(--color-text-primary)' }} />
          </div>
          {lista.length > 1 && (
            <button type="button" onClick={() => onChange(todosDaLista ? value.filter((v) => !lista.some((o) => o.value === v)) : [...new Set([...value, ...lista.map((o) => o.value)])])}
              className="text-left px-3 py-1.5 text-xs font-semibold rounded-md hover:bg-gray-50" style={{ color: 'var(--color-brand)' }}>
              {todosDaLista ? 'Desmarcar todos' : q ? 'Marcar os encontrados' : 'Marcar todos'}
            </button>
          )}
          <div role="listbox" aria-multiselectable className="max-h-56 overflow-y-auto">
            {lista.length === 0 && <p className="px-3 py-2 text-sm" style={{ color: 'var(--color-text-muted)' }}>{vazio}</p>}
            {lista.map((o) => (
              <label key={o.value} role="option" aria-selected={marcados.has(o.value)} className="flex items-center gap-2.5 px-3 py-1.5 text-sm cursor-pointer hover:bg-gray-50 rounded-md">
                <input type="checkbox" checked={marcados.has(o.value)} onChange={() => alternar(o.value)} className="w-4 h-4" style={{ accentColor: 'var(--color-brand)' }} />
                <span className="flex-1 truncate" style={{ color: 'var(--color-text-primary)' }}>{o.label}</span>
                {o.detalhe && <span className="text-xs truncate" style={{ color: 'var(--color-text-muted)' }}>{o.detalhe}</span>}
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
