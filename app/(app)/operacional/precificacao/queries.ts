import { createAdminClient } from '@/lib/supabase/server'

export type ProdutoPrecificavel = {
  id: string
  nome: string
  tipo: 'produto' | 'servico'
  unidade_medida: string
  preco_custo: number | null
  preco_venda: number | null
  precificacao_rendimento: number | null
  precificacao_despesas_pct: number | null
  precificacao_impostos_pct: number | null
  precificacao_comissao_pct: number | null
  precificacao_margem_pct: number | null
}

export async function getProdutosPrecificaveis(companyId: string): Promise<ProdutoPrecificavel[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('products')
    .select('id, nome, tipo, unidade_medida, preco_custo, preco_venda, precificacao_rendimento, precificacao_despesas_pct, precificacao_impostos_pct, precificacao_comissao_pct, precificacao_margem_pct')
    .eq('company_id', companyId)
    .eq('ativo', true)
    .order('nome', { ascending: true })

  if (error) throw error
  return (data ?? []) as ProdutoPrecificavel[]
}

export type ExternalCost = {
  id: string
  nome: string
  descricao: string | null
  unidade: 'litro' | 'quilo' | 'hora' | 'mes' | 'km' | 'botijao' | 'unidade'
  valor_unitario: number
  ativo: boolean
  created_at: string
}

export async function getExternalCosts(companyId: string): Promise<ExternalCost[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('external_costs')
    .select('*')
    .eq('company_id', companyId)
    .order('nome', { ascending: true })

  if (error) throw error
  return (data ?? []) as ExternalCost[]
}

export type RecipeItem = {
  id: string
  product_id: string
  ingrediente_tipo: 'produto' | 'custo_externo'
  ingrediente_produto_id: string | null
  ingrediente_custo_id: string | null
  quantidade: number
}

export async function getRecipeItems(companyId: string): Promise<RecipeItem[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('pricing_recipe_items')
    .select('id, product_id, ingrediente_tipo, ingrediente_produto_id, ingrediente_custo_id, quantidade')
    .eq('company_id', companyId)

  if (error) throw error
  return (data ?? []) as RecipeItem[]
}
