import { createAdminClient } from '@/lib/supabase/server'

export type Employee = {
  id: string
  company_id: string
  nome: string
  cpf: string | null
  rg: string | null
  nascimento: string | null
  telefone: string | null
  email: string | null
  cargo: string | null
  departamento: string | null
  /** Cargo da Estrutura (migration 20261108000090); cargo e departamento são cópia dele */
  position_id?: string | null
  /** Exceção do laudo (migration 20261110000103); vazio segue o adicional do cargo */
  adicional_risco?: string | null
  local_trabalho: string | null
  salario: number | null
  plano_saude: boolean
  status: 'admissao' | 'experiencia' | 'ativo' | 'ferias' | 'afastado' | 'inativo' | 'demitido'
  data_admissao: string | null
  data_experiencia_fim: string | null
  fim_experiencia_1: string | null
  fim_experiencia_2: string | null
  data_demissao: string | null
  vcto_ferias: string | null
  conceder_ferias_ate: string | null
  exame_periodico: string | null
  status_contrato: 'assinado' | 'nao_tem' | 'nao_assinado' | null
  tipo_contrato: 'clt' | 'pj' | 'estagio' | 'menor_aprendiz' | 'autonomo' | null
  cnpj: string | null
  servico: string | null
  valor_servico: number | null
  pis_pasep: string | null
  matricula: string | null
  serie_ctps: string | null
  /** Número, UF e emissão da CTPS (migration 20261126000111) */
  numero_ctps?: string | null
  uf_ctps?: string | null
  ctps_emissao?: string | null
  certificado_reservista: string | null
  dependentes: number
  dados_bancarios: string | null
  grau_instrucao: string | null
  pin: string | null
  pin_ativo: boolean
  admission_stage: string | null
  profile_id: string | null
  foto_path: string | null
  /** Antigos: substituídos por CIN e CNH, ficam na ficha de quem já enviou */
  doc_rg_cnh_frente_path: string | null
  doc_rg_verso_path: string | null
  /** Identidade (CIN) e CNH (migration 20261126000111) */
  doc_cin_path?: string | null
  doc_cnh_path?: string | null
  doc_exame_admissional_path: string | null
  doc_cpf_path: string | null
  doc_comprovante_residencia_path: string | null
  doc_titulo_eleitor_path: string | null
  doc_ctps_path: string | null
  doc_pis_path: string | null
  doc_certidao_path: string | null
  doc_carta_proposta_path: string | null
  /** Contrato assinado, anexado no fim da admissão (migration 20261106000084) */
  doc_contrato_path?: string | null
  admissao_contabilidade_enviada_em?: string | null
  admissao_contabilidade_enviada_por?: string | null
  admissao_contabilidade_retorno_em?: string | null
  /** Arquivos da rescisão (migration 20261107000086) */
  doc_exame_demissional_path?: string | null
  doc_trct_path?: string | null
  created_at: string
  updated_at: string
  employee_benefits: { benefit_id: string }[]
}

export async function getEmployees(companyId: string): Promise<Employee[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('employees')
    .select('*, employee_benefits(benefit_id)')
    .eq('company_id', companyId)
    .order('nome', { ascending: true })

  if (error) throw error
  return (data ?? []) as unknown as Employee[]
}

export async function getEmployeeById(id: string, companyId: string): Promise<Employee | null> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('employees')
    .select('*, employee_benefits(benefit_id)')
    .eq('id', id)
    .eq('company_id', companyId)
    .single()

  if (error) return null
  return data as unknown as Employee
}

export async function getActiveEmployees(companyId: string): Promise<Employee[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('employees')
    .select('*, employee_benefits(benefit_id)')
    .eq('company_id', companyId)
    .in('status', ['experiencia', 'ativo'])
    .order('nome', { ascending: true })

  if (error) throw error
  return (data ?? []) as unknown as Employee[]
}
