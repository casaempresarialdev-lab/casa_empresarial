'use server'

import { revalidatePath } from 'next/cache'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { semAcesso } from '@/lib/auth/acesso'

async function getAuthUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

export async function aprovarPagamentoAction(orderId: string) {
  const negado = await semAcesso('financeiro.pagamentos')
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const admin = createAdminClient()
  const { data: order } = await admin
    .from('purchase_orders')
    .select('status, fornecedor_id, itens, valor_total')
    .eq('id', orderId)
    .single()

  if (!order) return { error: 'Pedido não encontrado.' }
  if (order.status !== 'aguardando_aprovacao') return { error: 'Esse pedido não está aguardando aprovação.' }
  if (!order.fornecedor_id) return { error: 'O pedido não tem fornecedor — não pode ser aprovado.' }
  if (!order.itens || (order.itens as unknown[]).length === 0) return { error: 'O pedido não tem itens — não pode ser aprovado.' }
  if (!order.valor_total || order.valor_total <= 0) return { error: 'O valor do pedido está zerado — não pode ser aprovado.' }

  const { error } = await admin.from('purchase_orders').update({
    status: 'aprovado',
    decidido_por_id: user.id,
    decidido_em: new Date().toISOString(),
    motivo_recusa: null,
  }).eq('id', orderId)

  if (error) return { error: error.message }
  revalidatePath('/financeiro/pagamentos')
  revalidatePath('/operacional/pedidos-compra')
  return { success: true }
}

export async function recusarPagamentoAction(orderId: string, motivo: string) {
  const negado = await semAcesso('financeiro.pagamentos')
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  if (!motivo.trim()) return { error: 'Informe o motivo da recusa.' }

  const admin = createAdminClient()
  const { data: order } = await admin.from('purchase_orders').select('status').eq('id', orderId).single()
  if (!order) return { error: 'Pedido não encontrado.' }
  if (order.status !== 'aguardando_aprovacao') return { error: 'Esse pedido não está aguardando aprovação.' }

  const { error } = await admin.from('purchase_orders').update({
    status: 'recusado',
    decidido_por_id: user.id,
    decidido_em: new Date().toISOString(),
    motivo_recusa: motivo.trim(),
  }).eq('id', orderId)

  if (error) return { error: error.message }
  revalidatePath('/financeiro/pagamentos')
  revalidatePath('/operacional/pedidos-compra')
  return { success: true }
}
