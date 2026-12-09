import { createAdminClient } from '@/lib/supabase/server'
import type { PurchaseOrder } from '../../operacional/pedidos-compra/queries'

export type Pagamento = PurchaseOrder & {
  fornecedor?: { nome: string; cpf_cnpj: string | null; tipo: string; email: string | null; telefone: string | null } | null
}

const SELECT_COM_RELACOES = '*, fornecedor:contacts(nome, cpf_cnpj, tipo, email, telefone), solicitante:profiles!purchase_orders_solicitado_por_id_fkey(name), decisor:profiles!purchase_orders_decidido_por_id_fkey(name)'

// Pedidos de Compra do Operacional, do ponto de vista de quem aprova o pagamento
export async function getPagamentos(companyId: string): Promise<Pagamento[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('purchase_orders')
    .select(SELECT_COM_RELACOES)
    .eq('company_id', companyId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as unknown as Pagamento[]
}
