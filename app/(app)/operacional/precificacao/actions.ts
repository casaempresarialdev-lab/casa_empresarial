'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/server'
import { semAcesso } from '@/lib/auth/acesso'

const UNIDADES_CUSTO = ['litro', 'quilo', 'hora', 'mes', 'km', 'botijao', 'unidade']

function parseExternalCostFields(formData: FormData) {
  const nome = (formData.get('nome') as string)?.trim()
  const descricao = (formData.get('descricao') as string)?.trim() || null
  const unidade = formData.get('unidade') as string
  const valorRaw = formData.get('valor_unitario') as string

  if (!nome) return { error: 'Informe o nome do custo.' }
  if (!UNIDADES_CUSTO.includes(unidade)) return { error: 'Selecione uma unidade válida.' }
  const valor_unitario = parseFloat(valorRaw)
  if (isNaN(valor_unitario) || valor_unitario < 0) return { error: 'Informe um valor válido.' }

  return { fields: { nome, descricao, unidade, valor_unitario } }
}

export async function createExternalCostAction(companyId: string, formData: FormData) {
  const negado = await semAcesso('operacional.precificacao', companyId)
  if (negado) return negado

  const parsed = parseExternalCostFields(formData)
  if ('error' in parsed) return parsed

  const admin = createAdminClient()
  const { error } = await admin.from('external_costs').insert({ company_id: companyId, ...parsed.fields })
  if (error) return { error: error.message }

  revalidatePath('/operacional/precificacao')
  return { success: true }
}

export async function updateExternalCostAction(companyId: string, id: string, formData: FormData) {
  const negado = await semAcesso('operacional.precificacao', companyId)
  if (negado) return negado

  const parsed = parseExternalCostFields(formData)
  if ('error' in parsed) return parsed

  const admin = createAdminClient()
  const { error } = await admin.from('external_costs').update(parsed.fields).eq('id', id).eq('company_id', companyId)
  if (error) return { error: error.message }

  revalidatePath('/operacional/precificacao')
  return { success: true }
}

// "Cancelar" deixa o custo inativo — deixa de aparecer nas receitas novas, mas receitas
// existentes que já o usam continuam funcionando (não é exclusão).
export async function inativarExternalCostAction(companyId: string, id: string) {
  const negado = await semAcesso('operacional.precificacao', companyId)
  if (negado) return negado

  const admin = createAdminClient()
  const { error } = await admin.from('external_costs').update({ ativo: false }).eq('id', id).eq('company_id', companyId)
  if (error) return { error: error.message }

  revalidatePath('/operacional/precificacao')
  return { success: true }
}

export async function reativarExternalCostAction(companyId: string, id: string) {
  const negado = await semAcesso('operacional.precificacao', companyId)
  if (negado) return negado

  const admin = createAdminClient()
  const { error } = await admin.from('external_costs').update({ ativo: true }).eq('id', id).eq('company_id', companyId)
  if (error) return { error: error.message }

  revalidatePath('/operacional/precificacao')
  return { success: true }
}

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
