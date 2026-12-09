import { createAdminClient } from '@/lib/supabase/server'

export type PedidoItem = {
  product_id: string | null
  nome: string
  qtd: number
  preco_unitario: number
  subtotal: number
}

export type PurchaseOrder = {
  id: string
  company_id: string
  numero: number
  fornecedor_id: string | null
  data: string
  data_entrega: string | null
  status: 'aguardando_aprovacao' | 'aprovado' | 'recusado' | 'recebido' | 'cancelado'
  itens: PedidoItem[]
  valor_total: number
  observacao: string | null
  numero_nota: string | null
  solicitado_por_id: string | null
  decidido_por_id: string | null
  decidido_em: string | null
  motivo_recusa: string | null
  created_at: string
  updated_at: string
  fornecedor?: { nome: string; cpf_cnpj: string | null; tipo: string } | null
  solicitante?: { name: string } | null
  decisor?: { name: string } | null
}

const SELECT_COM_RELACOES = '*, fornecedor:contacts(nome, cpf_cnpj, tipo), solicitante:profiles!purchase_orders_solicitado_por_id_fkey(name), decisor:profiles!purchase_orders_decidido_por_id_fkey(name)'

export async function getPurchaseOrders(companyId: string): Promise<PurchaseOrder[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('purchase_orders')
    .select(SELECT_COM_RELACOES)
    .eq('company_id', companyId)
    .order('numero', { ascending: false })

  if (error) throw error
  return (data ?? []) as unknown as PurchaseOrder[]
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

export async function getPurchaseOrderById(id: string, companyId: string): Promise<PurchaseOrder | null> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('purchase_orders')
    .select(SELECT_COM_RELACOES)
    .eq('id', id)
    .eq('company_id', companyId)
    .single()

  if (error) return null
  return data as unknown as PurchaseOrder
}

export async function getActiveProducts(companyId: string) {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('products')
    .select('id, nome, preco_custo, preco_venda, unidade_medida')
    .eq('company_id', companyId)
    .eq('ativo', true)
    .eq('tipo', 'produto')
    .order('nome', { ascending: true })

  if (error) return []
  return (data ?? []) as { id: string; nome: string; preco_custo: number | null; preco_venda: number | null; unidade_medida: string }[]
}
