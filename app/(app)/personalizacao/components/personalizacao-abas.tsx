'use client'

import { useState } from 'react'
import { Tabs } from '@/components/ui/form-steps'

// Abas de Personalização. Ambas ficam montadas, para não perder o que foi alterado ao trocar de aba.
export function PersonalizacaoAbas({ identidadeVisual, paginasCriadas }: {
  identidadeVisual: React.ReactNode
  paginasCriadas: React.ReactNode
}) {
  const [aba, setAba] = useState(0)
  return (
    <>
      <Tabs labels={['Identidade Visual', 'Páginas criadas']} step={aba} onSelect={setAba} />
      <div className={aba === 0 ? undefined : 'hidden'}>{identidadeVisual}</div>
      <div className={aba === 1 ? undefined : 'hidden'}>{paginasCriadas}</div>
    </>
  )
}
