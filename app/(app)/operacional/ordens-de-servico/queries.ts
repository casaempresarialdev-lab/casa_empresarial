import { createAdminClient } from '@/lib/supabase/server'
import { montarEtapas, ETAPA_AGENDAR, ETAPA_APROVACAO_CLIENTE, ETAPA_EXECUCAO, ETAPA_PROPOSTA, type Etapa } from './etapas'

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

export type ServiceOrder = {
  id: string
  company_id: string
  numero: number
  cliente_id: string | null
  data: string
  etapa: string
  cancelada: boolean
  local: string | null
  funcionario_id: string | null
  prioridade: 'baixa' | 'media' | 'alta' | 'urgente'
  autorizacao: 'nao_necessaria' | 'aguardando' | 'autorizada' | 'recusada'
  custo_estimado: number | null
  conclusao_esperada: string | null
  conclusao_real: string | null
  agendamento_em: string | null
  proposta_emitida_em: string | null
  execucao_concluida_em: string | null
  proposal_template_id: string | null
  proposta_token: string | null
  itens: OrdemServicoItem[]
  valor_total: number
  forma_pagamento: string | null
  observacao: string | null
  created_at: string
  updated_at: string
  cliente?: { nome: string; cpf_cnpj: string | null; tipo: string; email: string | null; whatsapp: string | null } | null
  funcionario?: { nome: string } | null
  materiais?: ServiceOrderMaterial[]
}

/** Se a etapa (padrão) já tem o que precisa para seguir para a próxima; sem isso, o avanço fica bloqueado */
export function etapaResolvida(order: ServiceOrder, etapaKey: string): boolean {
  switch (etapaKey) {
    case ETAPA_PROPOSTA: return !!order.proposta_emitida_em
    case ETAPA_APROVACAO_CLIENTE: return order.autorizacao === 'autorizada'
    case ETAPA_AGENDAR: return !!order.agendamento_em
    case ETAPA_EXECUCAO: return !!order.execucao_concluida_em
    default: return true
  }
}

const SELECT_COM_RELACOES = '*, cliente:contacts(nome, cpf_cnpj, tipo, email, whatsapp), funcionario:employees(nome), materiais:service_order_materiais(id, product_id, quantidade, produto:products(nome, unidade_medida))'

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

export async function getServiceOrder(orderId: string, companyId: string): Promise<ServiceOrder | null> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('service_orders')
    .select(SELECT_COM_RELACOES)
    .eq('id', orderId)
    .eq('company_id', companyId)
    .maybeSingle()

  if (error) throw error
  return data as unknown as ServiceOrder | null
}

/** Etapas da empresa, na ordem (inclui as inativas). Sem configuração, o fluxo padrão com tudo ativo. */
export async function getEtapasOrdensServico(companyId: string): Promise<Etapa[]> {
  const admin = createAdminClient()
  const { data } = await admin.from('service_order_settings').select('etapas').eq('company_id', companyId).maybeSingle()
  return montarEtapas(data?.etapas)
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
