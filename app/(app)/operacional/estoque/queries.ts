import { createAdminClient } from '@/lib/supabase/server'

export type ProdutoComEstoque = {
  id: string
  nome: string
  sku: string | null
  estoque_atual: number
  estoque_minimo: number
  unidade_medida: string
  preco_custo: number | null
  marca: string | null
  foto_url: string | null
}

// Saldos — só produtos (não serviço) com controle de estoque ligado
export async function getProdutosComEstoque(companyId: string): Promise<ProdutoComEstoque[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('products')
    .select('id, nome, sku, estoque_atual, estoque_minimo, unidade_medida, preco_custo, marca, foto_url')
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
  criado_por: string | null
  created_at: string
  produto?: { nome: string; unidade_medida: string } | null
  /** Nome de quem registrou (perfil de criado_por) */
  responsavel?: string | null
}

export async function getMovimentos(companyId: string): Promise<Movimento[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('stock_movements')
    .select('*, produto:products(nome, unidade_medida)')
    .eq('company_id', companyId)
    .order('created_at', { ascending: false })
    .limit(200)

  if (error) return []
  const movs = (data ?? []) as Movimento[]

  // Quem registrou: nome do perfil (acertos manuais guardam criado_por)
  const ids = [...new Set(movs.map((m) => m.criado_por).filter((x): x is string => !!x))]
  if (ids.length) {
    const { data: perfis } = await admin.from('profiles').select('id, name').in('id', ids)
    const nomes = new Map((perfis ?? []).map((p: { id: string; name: string | null }) => [p.id, p.name]))
    for (const m of movs) m.responsavel = m.criado_por ? nomes.get(m.criado_por) ?? null : null
  }
  return movs
}
