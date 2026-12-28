'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/server'
import { semAcesso } from '@/lib/auth/acesso'

// Precificação (protótipo): receita só com produtos do estoque. Linhas de "custo externo" que já
// existiam continuam sendo gravadas para o custo do item não mudar sem aviso; não se adicionam novas.

export type ReceitaItemInput = {
  ingrediente_tipo: 'produto' | 'custo_externo'
  ingrediente_produto_id: string | null
  ingrediente_custo_id: string | null
  quantidade: number
}

// Salva a receita completa de um produto (substitui os itens antigos) + rendimento e os
// 4 percentuais da precificação.
export async function salvarReceitaAction(
  companyId: string,
  productId: string,
  itens: ReceitaItemInput[],
  percentuais: {
    rendimento: number | null
    despesas_pct: number | null
    impostos_pct: number | null
    comissao_pct: number | null
    margem_pct: number | null
  }
) {
  const negado = await semAcesso('operacional.precificacao', companyId)
  if (negado) return negado

  for (const item of itens) {
    if (item.ingrediente_tipo === 'produto' && item.ingrediente_produto_id === productId) {
      return { error: 'Um produto não pode ser ingrediente da própria receita.' }
    }
    if (!item.quantidade || item.quantidade <= 0) {
      return { error: 'Informe uma quantidade válida para cada item da receita.' }
    }
  }

  const admin = createAdminClient()

  const { error: produtoErr } = await admin
    .from('products')
    .update({
      precificacao_rendimento: percentuais.rendimento,
      precificacao_despesas_pct: percentuais.despesas_pct,
      precificacao_impostos_pct: percentuais.impostos_pct,
      precificacao_comissao_pct: percentuais.comissao_pct,
      precificacao_margem_pct: percentuais.margem_pct,
    })
    .eq('id', productId)
    .eq('company_id', companyId)
  if (produtoErr) return { error: produtoErr.message }

  const { error: deleteErr } = await admin
    .from('pricing_recipe_items')
    .delete()
    .eq('product_id', productId)
    .eq('company_id', companyId)
  if (deleteErr) return { error: deleteErr.message }

  if (itens.length > 0) {
    const { error: insertErr } = await admin.from('pricing_recipe_items').insert(
      itens.map((item) => ({
        company_id: companyId,
        product_id: productId,
        ingrediente_tipo: item.ingrediente_tipo,
        ingrediente_produto_id: item.ingrediente_tipo === 'produto' ? item.ingrediente_produto_id : null,
        ingrediente_custo_id: item.ingrediente_tipo === 'custo_externo' ? item.ingrediente_custo_id : null,
        quantidade: item.quantidade,
      }))
    )
    if (insertErr) return { error: insertErr.message }
  }

  revalidatePath('/operacional/precificacao')
  return { success: true }
}

export async function aplicarPrecoAction(companyId: string, productId: string, precoVenda: number) {
  const negado = await semAcesso('operacional.precificacao', companyId)
  if (negado) return negado

  if (!precoVenda || precoVenda <= 0) return { error: 'Preço sugerido inválido.' }

  const admin = createAdminClient()
  const { error } = await admin
    .from('products')
    .update({ preco_venda: precoVenda })
    .eq('id', productId)
    .eq('company_id', companyId)
  if (error) return { error: error.message }

  revalidatePath('/operacional/precificacao')
  revalidatePath('/operacional/produtos')
  return { success: true }
}

export async function salvarCustoAction(companyId: string, productId: string, custoPorUnidade: number) {
  const negado = await semAcesso('operacional.precificacao', companyId)
  if (negado) return negado

  if (custoPorUnidade === null || custoPorUnidade < 0 || isNaN(custoPorUnidade)) {
    return { error: 'Custo calculado inválido.' }
  }

  const admin = createAdminClient()
  const { error } = await admin
    .from('products')
    .update({ preco_custo: custoPorUnidade })
    .eq('id', productId)
    .eq('company_id', companyId)
  if (error) return { error: error.message }

  revalidatePath('/operacional/precificacao')
  revalidatePath('/operacional/produtos')
  return { success: true }
}
