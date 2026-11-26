'use client'

import { Breadcrumb } from '@/components/layout/breadcrumb'
import { EmpresaForm } from './empresa-form'
import type { Company, CompanyBank } from '../queries'

interface Props {
  company: Company | null
  banks: CompanyBank[]
}

// Minha Empresa: dados cadastrais. A estrutura (departamentos e cargos) fica em Pessoas → Organograma.
export function EmpresaAbas({ company, banks }: Props) {
  return (
    <div className="w-full">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Minha Empresa</h1>
        <Breadcrumb />
      </div>
      <EmpresaForm company={company} banks={banks} />
    </div>
  )
}
