'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { AddButton } from '@/components/ui/add-button'
import { CED_REDES, mesCurto, numeroBr } from '@/lib/marketing/calendario'
import type { RegistroRede } from '../queries'
import { IconeRede } from './ced-ui'
import { FormRegistro } from './formularios'

// Aba Redes sociais (protótipo): um quadro por rede que tem registro. Pelo PDF, o quadro mostra os
// seguidores do último mês. Ao clicar, abre a página da rede (/marketing/calendario/redes/[rede]).

interface Props {
  registros: RegistroRede[]
  companyId: string
}

export function AbaRedes({ registros, companyId }: Props) {
  const router = useRouter()
  const [novo, setNovo] = useState(false)

  // registros já vêm do mais recente para o mais antigo
  const redes = CED_REDES
    .map((r) => ({ ...r, ultimo: registros.find((x) => x.rede === r.id) }))
    .filter((r) => r.ultimo)

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>{redes.length} {redes.length === 1 ? 'rede acompanhada' : 'redes acompanhadas'}</p>
        <AddButton onClick={() => setNovo(true)} label="Novo registro" />
      </div>

      {novo && (
        <FormRegistro
          companyId={companyId}
          onSalvo={(rede) => { setNovo(false); router.push(`/marketing/calendario/redes/${rede}`); router.refresh() }}
          onCancel={() => setNovo(false)}
        />
      )}

      {redes.length === 0 ? (
        <div className="app-card p-5 py-10 text-center">
          <p className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>Nenhuma rede</p>
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Registre, todo mês, os números de cada rede para acompanhar a evolução.</p>
        </div>
      ) : (
        <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
          {redes.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => router.push(`/marketing/calendario/redes/${r.id}`)}
              aria-label={`Abrir ${r.label}`}
              className="app-card flex flex-col items-center gap-2 px-4 py-6 text-center cursor-pointer transition-shadow hover:shadow-md"
            >
              <IconeRede rede={r.id} />
              <span className="text-base font-semibold" style={{ color: 'var(--color-text-primary)' }}>{r.label}</span>
              <span className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                <strong>{numeroBr(r.ultimo!.seguidores)}</strong> seguidores
              </span>
              <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>em {mesCurto(r.ultimo!.mes)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
