// Tipos e constantes de Comissões sem dependência de código server-only (createAdminClient) —
// importado tanto por queries.ts/actions.ts quanto pelos Client Components.

export type CommissionBase = 'faturamento' | 'receita_bruta' | 'lucro_liquido' | 'produtos_vendidos' | 'taxa_servico'
export type CommissionTipo = 'percentual' | 'valor_fixo_dia'

export const BASE_LABEL: Record<CommissionBase, string> = {
  faturamento:       'Faturamento',
  receita_bruta:     'Receita bruta',
  lucro_liquido:      'Lucro líquido',
  produtos_vendidos: 'Produtos vendidos',
  taxa_servico:      'Taxa de serviço',
}

// Regra padrão (sem funcionário) só aceita estas 3 — mesma restrição do CHECK da migration
export const BASES_REGRA_PADRAO: CommissionBase[] = ['faturamento', 'receita_bruta', 'lucro_liquido']
export const BASES_REGRA_FUNCIONARIO: CommissionBase[] = ['faturamento', 'receita_bruta', 'lucro_liquido', 'produtos_vendidos', 'taxa_servico']

export type CommissionRule = {
  id: string
  employee_id: string | null
  tipo: CommissionTipo
  base: CommissionBase | null
  percentual: number | null
  valor_fixo: number | null
  ativo: boolean
}

export type VendedorComissao = {
  employee_id: string
  nome: string
  produtos_vendidos: number
  taxa_servico: number
  faturamento: number
  receita_bruta: number
  lucro_liquido: number
  dias_trabalhados: number
  regra: CommissionRule | null
  valor_comissao: number
}
