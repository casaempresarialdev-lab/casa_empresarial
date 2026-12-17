'use client'

import { SummaryCard } from '@/components/modules/dashboard/summary-card'
import type { CustomPage } from '../../queries'
import type { PaginaParaIndicador } from '../../queries'
import type { ConfigPainel } from '@/lib/menu-customizado/types'

function formatarNumero(v: number) {
  return v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
}

interface Props {
  pagina: CustomPage
  companyId: string
  config: ConfigPainel
  paginasIndicador: PaginaParaIndicador[]
  valores: Record<string, number>
}

export function PainelView({ config, paginasIndicador, valores }: Props) {
  const indicadores = config.indicadores ?? []

  if (indicadores.length === 0) {
    return (
      <div className="app-card p-8 text-center text-sm" style={{ color: 'var(--color-text-muted)' }}>
        Nenhum indicador configurado ainda. Use "Configurar" no menu da página para adicionar.
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {indicadores.map((ind, i) => {
        const valor = ind.fonte === 'manual' ? (ind.valorManual ?? 0) : (valores[ind.id] ?? 0)
        const origem = ind.fonte === 'manual' ? 'Valor manual' : `${ind.fonte === 'contagem' ? 'Contagem' : 'Soma'} · ${paginasIndicador.find((p) => p.id === ind.paginaRefId)?.nome ?? '—'}`
        return (
          <SummaryCard
            key={ind.id}
            icon="chart"
            title={ind.nome}
            value={formatarNumero(valor)}
            caption={ind.nota || origem}
            delay={i * 40}
          />
        )
      })}
    </div>
  )
}
