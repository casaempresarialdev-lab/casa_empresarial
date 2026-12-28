// Peças pequenas da Gestão de clientes: selo colorido, lista simples, texto de ajuda e estado vazio.

const TOM = {
  bad: { fundo: '#FEE2E2', cor: '#B91C1C' },
  warn: { fundo: '#FEF3C7', cor: '#B45309' },
  ok: { fundo: '#DCFCE7', cor: '#15803D' },
} as const

export function Selo({ texto, tom }: { texto: string; tom: keyof typeof TOM }) {
  const s = TOM[tom]
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap" style={{ backgroundColor: s.fundo, color: s.cor }}>
      {texto}
    </span>
  )
}

export function Ajuda({ children, className = 'mb-3' }: { children: React.ReactNode; className?: string }) {
  return <p className={`text-sm ${className}`} style={{ color: 'var(--color-text-muted)' }}>{children}</p>
}

export function Lista({ itens }: { itens: React.ReactNode[] }) {
  if (!itens.length) return <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Nada por aqui.</p>
  return (
    <ul className="list-disc pl-5 text-sm flex flex-col gap-0.5" style={{ color: 'var(--color-text-primary)' }}>
      {itens.map((x, i) => <li key={i}>{x}</li>)}
    </ul>
  )
}

export function Vazio({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className="app-card py-10 px-5 text-center">
      <p className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>{titulo}</p>
      <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>{texto}</p>
    </div>
  )
}

export function Titulo2({ children, className = 'mt-8 mb-1' }: { children: React.ReactNode; className?: string }) {
  return <h2 className={`text-lg font-bold ${className}`} style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{children}</h2>
}
