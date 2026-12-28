'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Tabs } from '@/components/ui/form-steps'
import type { ConteudoMarketing, IdeiaMarketing, RegistroRede } from '../queries'
import { AbaAgenda } from './aba-agenda'
import { AbaIdeias } from './aba-ideias'
import { AbaRedes } from './aba-redes'

// Calendário Editorial (protótipo do Rodrigo): uma página com as abas Agenda, Ideias e Redes sociais.
// A aba fica na URL (?aba=ideias / ?aba=redes) para o Voltar das fichas cair no lugar certo.

export type AbaCed = 'agenda' | 'ideias' | 'redes'
const ABAS: { id: AbaCed; label: string }[] = [
  { id: 'agenda', label: 'Agenda' },
  { id: 'ideias', label: 'Ideias' },
  { id: 'redes', label: 'Redes sociais' },
]

interface Props {
  conteudos: ConteudoMarketing[]
  ideias: IdeiaMarketing[]
  registros: RegistroRede[]
  companyId: string
  aba: AbaCed
  dia: string | null
}

export function CalendarioClient({ conteudos, ideias, registros, companyId, aba: abaInicial, dia }: Props) {
  const router = useRouter()
  const [aba, setAba] = useState<AbaCed>(abaInicial)
  const [diaSel, setDiaSel] = useState<string | null>(dia)

  function trocarAba(a: AbaCed) {
    setAba(a)
    router.replace(a === 'agenda' ? '/marketing/calendario' : `/marketing/calendario?aba=${a}`, { scroll: false })
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Calendário Editorial</h1>
        <Breadcrumb />
      </div>

      <Tabs labels={ABAS.map((a) => a.label)} step={ABAS.findIndex((a) => a.id === aba)} onSelect={(i) => trocarAba(ABAS[i].id)} />

      {aba === 'agenda' && <AbaAgenda key={diaSel ?? 'hoje'} conteudos={conteudos} companyId={companyId} diaInicial={diaSel} />}
      {aba === 'ideias' && <AbaIdeias ideias={ideias} companyId={companyId} onAgendada={(d) => { setDiaSel(d); setAba('agenda'); router.replace(`/marketing/calendario?dia=${d}`, { scroll: false }) }} />}
      {aba === 'redes' && <AbaRedes registros={registros} companyId={companyId} />}
    </>
  )
}
