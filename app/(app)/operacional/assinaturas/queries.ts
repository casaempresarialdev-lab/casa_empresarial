import { createAdminClient } from '@/lib/supabase/server'

export type SubscriptionItem = {
  id: string
  company_id: string
  origem: 'novo' | 'vinculado'
  produto_id: string | null
  nome: string
  descricao: string | null
  categoria: string | null
  valor_mensal: number
  dia_vencimento: number
  unidade_label: string
  quantidade_unidades: number | null
  ativo: boolean
  created_at: string
}

export async function getSubscriptionItems(companyId: string): Promise<SubscriptionItem[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('subscription_items')
    .select('*')
    .eq('company_id', companyId)
    .order('nome', { ascending: true })

  if (error) throw error
  return (data ?? []) as SubscriptionItem[]
}

export type Subscription = {
  id: string
  company_id: string
  contact_id: string
  subscription_item_id: string
  identificador: string | null
  valor_mensal: number
  dia_vencimento: number
  situacao: 'ativa' | 'pausada' | 'inadimplente' | 'cancelada'
  created_at: string
  contato?: { nome: string } | null
  item?: { nome: string; unidade_label: string } | null
}

const SELECT_COM_RELACOES = '*, contato:contacts(nome), item:subscription_items(nome, unidade_label)'

export async function getSubscriptions(companyId: string): Promise<Subscription[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('subscriptions')
    .select(SELECT_COM_RELACOES)
    .eq('company_id', companyId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as unknown as Subscription[]
}

export async function getClientes(companyId: string): Promise<{ id: string; nome: string }[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('contacts')
    .select('id, nome')
    .eq('company_id', companyId)
    .in('papel', ['cliente', 'ambos'])
    .order('nome', { ascending: true })

  if (error) throw error
  return data ?? []
}

export async function getProdutosServicosVinculaveis(companyId: string): Promise<{ id: string; nome: string; tipo: 'produto' | 'servico'; preco_venda: number | null }[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('products')
    .select('id, nome, tipo, preco_venda')
    .eq('company_id', companyId)
    .eq('ativo', true)
    .order('nome', { ascending: true })

  if (error) throw error
  return data ?? []
}
