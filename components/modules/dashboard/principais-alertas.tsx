import Link from 'next/link'
import { Icon } from '@/components/ui/icon'

// "Principais alertas" da Visão geral (protótipo do Rodrigo). Por enquanto só os planos do Planejamento
// Estratégico (item 4 do PDF): atrasados (nível 2, vermelho) e marcados "Ir para Alerta" (nível 1, amarelo).

export type Alerta = { nivel: 1 | 2; texto: string; href: string; link: string }

const COR = {
  2: { fundo: '#FEE2E2', cor: '#B91C1C', rotulo: 'Importante' },
  1: { fundo: '#FEF3C7', cor: '#B45309', rotulo: 'Atenção' },
} as const

export function PrincipaisAlertas({ alertas, className }: { alertas: Alerta[]; className?: string }) {
  if (!alertas.length) return null
  return (
    <section className={className} aria-label="Principais alertas">
      <h2 className="animate-enter flex items-center gap-2 text-lg font-bold mb-4" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)', animationDelay: '560ms' }}>
        <Icon name="flag" />
        Principais alertas
      </h2>
      <ul className="app-card divide-y animate-enter" style={{ animationDelay: '580ms', borderColor: 'var(--color-bg-surface)' }}>
        {alertas.map((a, i) => {
          const c = COR[a.nivel]
          return (
            <li key={i} className="flex flex-wrap items-center gap-3 px-5 py-3" style={{ borderColor: 'var(--color-bg-surface)' }}>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap" style={{ backgroundColor: c.fundo, color: c.cor }}>{c.rotulo}</span>
              <span className="text-sm flex-1 min-w-[200px]" style={{ color: 'var(--color-text-primary)' }}>{a.texto}</span>
              <Link href={a.href} className="text-sm font-semibold hover:underline" style={{ color: 'var(--color-brand)' }}>{a.link} ›</Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
