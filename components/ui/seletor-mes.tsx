'use client'

import { usePathname, useRouter } from 'next/navigation'
import { Icon } from '@/components/ui/icon'

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

export const rotuloMes = (mesAno: string) => {
  const [ano, mes] = mesAno.split('-').map(Number)
  return `${MESES[mes - 1]} ${ano}`
}

/** ‹ Novembro 2026 › — troca o mês pela URL (?mes=MM&ano=AAAA), como na Folha de Pagamento */
export function SeletorMes({ mesAno, children }: { mesAno: string; /** Ao lado do mês (ex.: selo de folha fechada) */ children?: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [ano, mes] = mesAno.split('-').map(Number)

  function navegar(delta: number) {
    const d = new Date(Date.UTC(ano, mes - 1 + delta, 1))
    router.push(`${pathname}?mes=${String(d.getUTCMonth() + 1).padStart(2, '0')}&ano=${d.getUTCFullYear()}`)
  }

  const seta = 'w-9 h-9 rounded-lg flex items-center justify-center transition-colors hover:bg-gray-100 cursor-pointer'
  return (
    <div className="flex items-center gap-1" style={{ color: 'var(--color-sidebar-text)' }}>
      <button type="button" onClick={() => navegar(-1)} aria-label="Mês anterior" className={seta}><Icon name="chevron-left" size={18} /></button>
      <span className="w-36 text-center text-sm font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{rotuloMes(mesAno)}</span>
      <button type="button" onClick={() => navegar(1)} aria-label="Próximo mês" className={seta}><Icon name="chevron-right" size={18} /></button>
      {children && <span className="ml-2">{children}</span>}
    </div>
  )
}

/** Selo ao lado do mês: folha fechada (valores definitivos) ou estimativa */
export function SeloFolha({ fechada }: { fechada: boolean }) {
  return (
    <span
      className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap"
      style={fechada ? { backgroundColor: 'var(--color-brand-light)', color: 'var(--color-brand)' } : { backgroundColor: '#FEF3C7', color: '#B45309' }}
      title={fechada ? 'Valores da folha fechada deste mês' : 'Folha ainda aberta: valores calculados com a equipe e o ponto de agora'}
    >
      {fechada ? 'Folha fechada' : 'Estimativa'}
    </span>
  )
}
