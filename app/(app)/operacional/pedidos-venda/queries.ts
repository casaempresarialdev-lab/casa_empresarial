import { createAdminClient } from '@/lib/supabase/server'

export type PedidoVendaItem = {
  product_id: string | null
  nome: string
  qtd: number
  preco_unitario: number
  subtotal: number
}

export type SaleOrder = {
  id: string
  company_id: string
  numero: number
  cliente_id: string | null
  data: string
  data_entrega: string | null
  status: 'orcamento' | 'confirmado' | 'em_producao' | 'enviado' | 'entregue' | 'recusado' | 'cancelado'
  itens: PedidoVendaItem[]
  desconto: number
  frete: number | null
  parcelas: number | null
  vendedor_id: string | null
  valor_total: number
  forma_pagamento: string | null
  observacao: string | null
  numero_nota: string | null
  created_at: string
  updated_at: string
  cliente?: { nome: string; cpf_cnpj: string | null; tipo: string } | null
  vendedor?: { nome: string } | null
}

const SELECT_COM_RELACOES = '*, cliente:contacts(nome, cpf_cnpj, tipo), vendedor:employees(nome)'

export async function getSaleOrders(companyId: string): Promise<SaleOrder[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('sale_orders')
    .select(SELECT_COM_RELACOES)
    .eq('company_id', companyId)
    .order('numero', { ascending: false })

  if (error) throw error
  return (data ?? []) as unknown as SaleOrder[]
}

export async function getSaleOrderById(id: string, companyId: string): Promise<SaleOrder | null> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('sale_orders')
    .select(SELECT_COM_RELACOES)
    .eq('id', id)
    .eq('company_id', companyId)
    .single()

  if (error) return null
  return data as unknown as SaleOrder
}

export async function getVendedores(companyId: string): Promise<{ id: string; nome: string }[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('employees')
    .select('id, nome')
    .eq('company_id', companyId)
    .not('status', 'in', '(inativo,demitido)')
    .order('nome', { ascending: true })

  if (error) return []
  return (data ?? []) as { id: string; nome: string }[]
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

export async function getActiveProducts(companyId: string) {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('products')
    .select('id, nome, preco_venda, unidade_medida')
    .eq('company_id', companyId)
    .eq('ativo', true)
    .order('nome', { ascending: true })

  if (error) return []
  return (data ?? []) as { id: string; nome: string; preco_venda: number | null; unidade_medida: string }[]
}
