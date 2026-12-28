'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Tabs } from '@/components/ui/form-steps'
import type { ClienteGc, ContatoPv, LeadGc, Lembrete, OcorrenciaGc, VendaGc } from '@/lib/marketing/gestao-clientes'
import type { Plano } from '@/lib/marketing/planejamento'
import { AbaJornada } from './aba-jornada'
import { AbaPosVenda } from './aba-pos-venda'
import { AbaSwot } from './aba-swot'

// Gestão de clientes (protótipo do Rodrigo): uma página com as abas Jornada do cliente, Pós-venda e Matriz SWOT.
// A aba fica na URL (?aba=pos / ?aba=swot).

export type AbaGc = 'jornada' | 'pos' | 'swot'
const ABAS: { id: AbaGc; label: string }[] = [
  { id: 'jornada', label: 'Jornada do cliente' },
  { id: 'pos', label: 'Pós-venda' },
  { id: 'swot', label: 'Matriz SWOT' },
]

interface Props {
  aba: AbaGc
  companyId: string
  leads: LeadGc[]
  clientes: ClienteGc[]
  vendas: VendaGc[]
  ocorrencias: OcorrenciaGc[]
  contatos: ContatoPv[]
  lembretes: Lembrete[]
  quemFez: string[]
  semMigration: boolean
  planos: Plano[]
}

export function GestaoClientesClient({ aba: abaInicial, companyId, leads, clientes, vendas, ocorrencias, contatos, lembretes, quemFez, semMigration, planos }: Props) {
  const router = useRouter()
  const [aba, setAba] = useState<AbaGc>(abaInicial)

  function trocarAba(a: AbaGc) {
    setAba(a)
    router.replace(a === 'jornada' ? '/marketing/gestao-clientes' : `/marketing/gestao-clientes?aba=${a}`, { scroll: false })
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Gestão de clientes</h1>
        <Breadcrumb />
      </div>

      <Tabs labels={ABAS.map((a) => a.label)} step={ABAS.findIndex((a) => a.id === aba)} onSelect={(i) => trocarAba(ABAS[i].id)} />

      {aba === 'jornada' && <AbaJornada leads={leads} vendas={vendas} ocorrencias={ocorrencias} />}
      {aba === 'pos' && (
        <AbaPosVenda companyId={companyId} ocorrencias={ocorrencias} contatos={contatos} lembretes={lembretes}
          clientes={clientes} quemFez={quemFez} semMigration={semMigration} />
      )}
      {aba === 'swot' && <AbaSwot leads={leads} clientes={clientes} vendas={vendas} ocorrencias={ocorrencias} temContatoPv={contatos.length > 0} planos={planos} />}
    </>
  )
}
