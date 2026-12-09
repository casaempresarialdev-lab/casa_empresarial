'use server'

import { revalidatePath } from 'next/cache'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { semAcesso } from '@/lib/auth/acesso'

async function getAuthUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

// Acerto manual — entrada ou saída, com motivo obrigatório (perda, quebra, doação, contagem divergente etc.)
export async function createAjusteEstoqueAction(companyId: string, formData: FormData) {
  const negado = await semAcesso('operacional.estoque', companyId)
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const productId = formData.get('product_id') as string
  const tipo = formData.get('tipo') as string
  const quantidadeRaw = formData.get('quantidade') as string
  const motivo = (formData.get('motivo') as string)?.trim()

  if (!productId) return { error: 'Selecione o produto.' }
  if (tipo !== 'entrada' && tipo !== 'saida') return { error: 'Selecione entrada ou saída.' }
  const quantidade = parseInt(quantidadeRaw, 10)
  if (!quantidade || quantidade <= 0) return { error: 'Informe uma quantidade válida.' }
  if (!motivo) return { error: 'Informe o motivo do acerto.' }

  const admin = createAdminClient()
  const { data: produto, error: produtoErr } = await admin
    .from('products')
    .select('estoque_atual, nome')
    .eq('id', productId)
    .eq('company_id', companyId)
    .single()
  if (produtoErr || !produto) return { error: 'Produto não encontrado.' }

  const novoSaldo = tipo === 'entrada' ? produto.estoque_atual + quantidade : produto.estoque_atual - quantidade
  if (novoSaldo < 0) return { error: `Estoque insuficiente de "${produto.nome}" (disponível: ${produto.estoque_atual}).` }

  const { error: updateErr } = await admin.from('products').update({ estoque_atual: novoSaldo }).eq('id', productId)
  if (updateErr) return { error: updateErr.message }

  const { error: movErr } = await admin.from('stock_movements').insert({
    company_id: companyId,
    product_id: productId,
    tipo,
    quantidade,
    motivo,
    origem: 'ajuste',
    criado_por: user.id,
  })
  if (movErr) return { error: movErr.message }

  revalidatePath('/operacional/estoque')
  revalidatePath('/operacional/produtos')
  return { success: true }
}
