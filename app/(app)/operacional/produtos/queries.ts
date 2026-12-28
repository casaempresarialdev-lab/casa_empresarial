import { createAdminClient } from '@/lib/supabase/server'

export type Product = {
  id: string
  company_id: string
  nome: string
  descricao: string | null
  sku: string | null
  codigo_barras: string | null
  categoria: string | null
  marca: string | null
  tipo: 'produto' | 'servico'
  preco_venda: number | null
  preco_custo: number | null
  preco_promocional: number | null
  margem: number | null
  estoque_atual: number
  estoque_minimo: number
  unidade_medida: string
  controle_estoque: boolean
  local_estoque: string | null
  validade: string | null
  prazo_reposicao_dias: number | null
  fornecedor_principal_id: string | null
  peso_kg: number | null
  altura_cm: number | null
  largura_cm: number | null
  profundidade_cm: number | null
  foto_url: string | null
  tipo_fiscal: 'mercadoria' | 'servico' | 'materia_prima' | 'produto_acabado' | null
  ncm: string | null
  origem: 'nacional' | 'importado' | null
  cest: string | null
  cfop: string | null
  csosn: string | null
  ativo: boolean
  created_at: string
  updated_at: string
}

export async function getProducts(companyId: string): Promise<Product[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('products')
    .select('*')
    .eq('company_id', companyId)
    .order('nome', { ascending: true })

  if (error) throw error
  return (data ?? []) as Product[]
}

export async function getFornecedores(companyId: string): Promise<{ id: string; nome: string }[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('contacts')
    .select('id, nome')
    .eq('company_id', companyId)
    .in('papel', ['fornecedor', 'ambos'])
    .order('nome', { ascending: true })

  if (error) return []
  return (data ?? []) as { id: string; nome: string }[]
}

export async function getProductById(id: string, companyId: string): Promise<Product | null> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('products')
    .select('*')
    .eq('id', id)
    .eq('company_id', companyId)
    .single()

  if (error) return null
  return data as Product
}
