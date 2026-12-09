import { createAdminClient } from '@/lib/supabase/server'

export type ProdutoComEstoque = {
  id: string
  nome: string
  sku: string | null
  estoque_atual: number
  estoque_minimo: number
  unidade_medida: string
  preco_custo: number | null
}

// Saldos — só produtos (não serviço) com controle de estoque ligado
export async function getProdutosComEstoque(companyId: string): Promise<ProdutoComEstoque[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('products')
    .select('id, nome, sku, estoque_atual, estoque_minimo, unidade_medida, preco_custo')
    .eq('company_id', companyId)
    .eq('tipo', 'produto')
    .eq('controle_estoque', true)
    .eq('ativo', true)
    .order('nome', { ascending: true })

  if (error) throw error
  return (data ?? []) as ProdutoComEstoque[]
}

export type Movimento = {
  id: string
  product_id: string
  tipo: 'entrada' | 'saida' | 'ajuste'
  quantidade: number
  motivo: string | null
  origem: 'pedido_compra' | 'pedido_venda' | 'ajuste'
  origem_id: string | null
  created_at: string
  produto?: { nome: string } | null
}

export async function getMovimentos(companyId: string): Promise<Movimento[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('stock_movements')
    .select('*, produto:products(nome)')
    .eq('company_id', companyId)
    .order('created_at', { ascending: false })
    .limit(200)

  if (error) return []
  return (data ?? []) as Movimento[]
}
