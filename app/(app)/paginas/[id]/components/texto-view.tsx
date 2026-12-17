'use client'

import { Icon } from '@/components/ui/icon'
import type { ConfigTexto } from '@/lib/menu-customizado/types'

export function TextoView({ config }: { config: ConfigTexto }) {
  const links = config.links ?? []

  return (
    <div className="app-card p-6 flex flex-col gap-4">
      {config.titulo && (
        <h2 className="text-xl font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{config.titulo}</h2>
      )}
      {config.texto ? (
        <p className="text-sm whitespace-pre-wrap" style={{ color: 'var(--color-text-secondary)' }}>{config.texto}</p>
      ) : (
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Nenhum texto cadastrado ainda. Use "Configurar" no menu da página.</p>
      )}
      {links.length > 0 && (
        <div className="flex flex-col gap-2 pt-2 border-t" style={{ borderColor: 'var(--color-bg-surface)' }}>
          {links.map((link, i) => (
            <a key={i} href={link.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm font-medium hover:underline" style={{ color: 'var(--color-brand)' }}>
              <Icon name="external" size={16} />
              {link.nome}
            </a>
          ))}
        </div>
      )}
    </div>
  )
}
