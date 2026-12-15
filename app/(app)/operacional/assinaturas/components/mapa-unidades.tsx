'use client'

import type { Subscription, SubscriptionItem } from '../queries'

interface Props {
  item: SubscriptionItem
  ocupantes: Subscription[]
  onClickOcupada: (s: Subscription) => void
  onClickLivre: () => void
}

// Mapa visual das unidades do item (vaga, armário, matrícula...) — verde = ocupada, cinza = livre.
// Não existe número de vaga estruturado no banco; as células só refletem a contagem ocupadas/livres.
export function MapaUnidades({ item, ocupantes, onClickOcupada, onClickLivre }: Props) {
  const total = item.quantidade_unidades ?? 0
  const livres = Math.max(0, total - ocupantes.length)

  return (
    <div className="flex flex-wrap gap-1.5 pl-3">
      {ocupantes.map((s) => (
        <button
          key={s.id}
          type="button"
          title={`${s.contato?.nome ?? 'Cliente removido'}${s.identificador ? ` · ${s.identificador}` : ''}`}
          onClick={() => onClickOcupada(s)}
          className="w-7 h-7 rounded-md text-[10px] font-semibold flex items-center justify-center shrink-0 transition-transform hover:scale-110"
          style={{
            backgroundColor: s.situacao === 'inadimplente' ? '#FEE2E2' : '#DCFCE7',
            color: s.situacao === 'inadimplente' ? '#B91C1C' : '#15803D',
          }}
        >
          {(s.contato?.nome ?? '?').trim().charAt(0).toUpperCase()}
        </button>
      ))}
      {Array.from({ length: livres }).map((_, idx) => (
        <button
          key={`livre-${idx}`}
          type="button"
          title="Vaga livre — clique para criar uma assinatura"
          onClick={onClickLivre}
          className="w-7 h-7 rounded-md shrink-0 transition-transform hover:scale-110"
          style={{ backgroundColor: 'var(--color-bg-surface)', border: '1px dashed var(--color-text-muted)' }}
        />
      ))}
    </div>
  )
}
