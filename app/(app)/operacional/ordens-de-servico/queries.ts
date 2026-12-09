import { createAdminClient } from '@/lib/supabase/server'

export type OrdemServicoItem = {
  descricao: string
  valor: number
}

export type ServiceOrderMaterial = {
  id: string
  product_id: string
  quantidade: number
  produto?: { nome: string; unidade_medida: string } | null
}

export type ServiceOrderStage = {
  id: string
  company_id: string
  nome: string
  ordem: number
  is_conclusao: boolean
}

export async function getServiceOrderStages(companyId: string): Promise<ServiceOrderStage[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('service_order_stages')
    .select('*')
    .eq('company_id', companyId)
    .order('ordem', { ascending: true })

  if (error) throw error
  return (data ?? []) as ServiceOrderStage[]
}

export type ServiceOrder = {
  id: string
  company_id: string
  numero: number
  cliente_id: string | null
  data: string
  stage_id: string
  cancelada: boolean
  local: string | null
  funcionario_id: string | null
  prioridade: 'baixa' | 'media' | 'alta' | 'urgente'
  autorizacao: 'nao_necessaria' | 'aguardando' | 'autorizada' | 'recusada'
  custo_estimado: number | null
  conclusao_esperada: string | null
  conclusao_real: string | null
  agendamento_em: string | null
  itens: OrdemServicoItem[]
  valor_total: number
  forma_pagamento: string | null
  observacao: string | null
  created_at: string
  updated_at: string
  cliente?: { nome: string } | null
  funcionario?: { nome: string } | null
  materiais?: ServiceOrderMaterial[]
}

const SELECT_COM_RELACOES = '*, cliente:contacts(nome), funcionario:employees(nome), materiais:service_order_materiais(id, product_id, quantidade, produto:products(nome, unidade_medida))'

export async function getServiceOrders(companyId: string): Promise<ServiceOrder[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('service_orders')
    .select(SELECT_COM_RELACOES)
    .eq('company_id', companyId)
    .order('numero', { ascending: false })

  if (error) throw error
  return (data ?? []) as unknown as ServiceOrder[]
}

export async function getContacts(companyId: string) {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('contacts')
    .select('id, nome, tipo')
    .eq('company_id', companyId)
    .order('nome', { ascending: true })

  if (error) return []
  return (data ?? []) as { id: string; nome: string; tipo: string }[]
}

export async function getFuncionarios(companyId: string) {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('employees')
    .select('id, nome')
    .eq('company_id', companyId)
    .order('nome', { ascending: true })

  if (error) return []
  return (data ?? []) as { id: string; nome: string }[]
}

export async function getProdutosServicos(companyId: string) {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('products')
    .select('id, nome, unidade_medida')
    .eq('company_id', companyId)
    .eq('ativo', true)
    .order('nome', { ascending: true })

  if (error) return []
  return (data ?? []) as { id: string; nome: string; unidade_medida: string }[]
}
