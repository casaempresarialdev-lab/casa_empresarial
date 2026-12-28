'use server'

import { revalidatePath } from 'next/cache'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { semAcesso } from '@/lib/auth/acesso'

async function getAuthUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

function parseProductFields(formData: FormData) {
  const precoVendaRaw = formData.get('preco_venda') as string
  const precoCustoRaw = formData.get('preco_custo') as string
  const precoPromocionalRaw = formData.get('preco_promocional') as string
  const estoqueAtualRaw = formData.get('estoque_atual') as string
  const estoqueMinimoRaw = formData.get('estoque_minimo') as string
  const prazoReposicaoRaw = formData.get('prazo_reposicao_dias') as string
  const pesoRaw = formData.get('peso_kg') as string
  const alturaRaw = formData.get('altura_cm') as string
  const larguraRaw = formData.get('largura_cm') as string
  const profundidadeRaw = formData.get('profundidade_cm') as string

  return {
    nome: formData.get('nome') as string,
    descricao: (formData.get('descricao') as string) || null,
    sku: (formData.get('sku') as string) || null,
    codigo_barras: (formData.get('codigo_barras') as string) || null,
    categoria: (formData.get('categoria') as string) || null,
    marca: (formData.get('marca') as string) || null,
    tipo: (formData.get('tipo') as string) || 'produto',
    preco_venda: precoVendaRaw ? parseFloat(precoVendaRaw.replace(',', '.')) : null,
    preco_custo: precoCustoRaw ? parseFloat(precoCustoRaw.replace(',', '.')) : null,
    preco_promocional: precoPromocionalRaw ? parseFloat(precoPromocionalRaw.replace(',', '.')) : null,
    estoque_atual: estoqueAtualRaw ? parseInt(estoqueAtualRaw) : 0,
    estoque_minimo: estoqueMinimoRaw ? parseInt(estoqueMinimoRaw) : 0,
    unidade_medida: (formData.get('unidade_medida') as string) || 'un',
    controle_estoque: formData.get('controle_estoque') !== 'false',
    local_estoque: (formData.get('local_estoque') as string) || null,
    validade: (formData.get('validade') as string) || null,
    prazo_reposicao_dias: prazoReposicaoRaw ? parseInt(prazoReposicaoRaw) : null,
    fornecedor_principal_id: (formData.get('fornecedor_principal_id') as string) || null,
    peso_kg: pesoRaw ? parseFloat(pesoRaw.replace(',', '.')) : null,
    altura_cm: alturaRaw ? parseFloat(alturaRaw.replace(',', '.')) : null,
    largura_cm: larguraRaw ? parseFloat(larguraRaw.replace(',', '.')) : null,
    profundidade_cm: profundidadeRaw ? parseFloat(profundidadeRaw.replace(',', '.')) : null,
    // margem é GENERATED ALWAYS — nunca enviar
    tipo_fiscal: (formData.get('tipo_fiscal') as string) || null,
    ncm: (formData.get('ncm') as string) || null,
    origem: (formData.get('origem') as string) || null,
    cest: (formData.get('cest') as string) || null,
    cfop: (formData.get('cfop') as string) || null,
    csosn: (formData.get('csosn') as string) || null,
  }
}

export async function createProductAction(companyId: string, formData: FormData) {
  const negado = await semAcesso('operacional.produtos', companyId)
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const fields = parseProductFields(formData)
  if (!fields.nome) return { error: 'Nome é obrigatório.' }

  const admin = createAdminClient()
  const { data: inserted, error } = await admin
    .from('products')
    .insert({ company_id: companyId, ativo: true, ...fields })
    .select('id')
    .single()

  if (error) return { error: error.message }

  const fotoFile = formData.get('foto_file') as File
  if (fotoFile && fotoFile.size > 0) {
    const ext = fotoFile.name.split('.').pop() || 'jpg'
    const path = `${companyId}/${inserted.id}.${ext}`
    const bytes = await fotoFile.arrayBuffer()
    const { error: uploadErr } = await admin.storage
      .from('produtos')
      .upload(path, bytes, { contentType: fotoFile.type, upsert: true })
    if (!uploadErr) {
      const { data: urlData } = admin.storage.from('produtos').getPublicUrl(path)
      await admin.from('products').update({ foto_url: urlData.publicUrl }).eq('id', inserted.id)
    }
  }

  revalidatePath('/operacional/produtos')
  return { success: true, id: inserted.id as string }
}

export async function updateProductAction(productId: string, formData: FormData) {
  const negado = await semAcesso('operacional.produtos')
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const fields = parseProductFields(formData)
  if (!fields.nome) return { error: 'Nome é obrigatório.' }

  const admin = createAdminClient()
  const { error } = await admin.from('products').update(fields).eq('id', productId)

  if (error) return { error: error.message }

  const fotoFile = formData.get('foto_file') as File
  if (fotoFile && fotoFile.size > 0) {
    const { data: existing } = await admin.from('products').select('company_id').eq('id', productId).single()
    if (existing) {
      const ext = fotoFile.name.split('.').pop() || 'jpg'
      const path = `${existing.company_id}/${productId}.${ext}`
      const bytes = await fotoFile.arrayBuffer()
      const { error: uploadErr } = await admin.storage
        .from('produtos')
        .upload(path, bytes, { contentType: fotoFile.type, upsert: true })
      if (!uploadErr) {
        const { data: urlData } = admin.storage.from('produtos').getPublicUrl(path)
        await admin.from('products').update({ foto_url: urlData.publicUrl }).eq('id', productId)
      }
    }
  }

  revalidatePath('/operacional/produtos')
  revalidatePath(`/operacional/produtos/${productId}`)
  return { success: true }
}

export async function toggleProductAtivoAction(productId: string, ativo: boolean) {
  const negado = await semAcesso('operacional.produtos')
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const admin = createAdminClient()
  const { error } = await admin.from('products').update({ ativo }).eq('id', productId)

  if (error) return { error: error.message }
  revalidatePath('/operacional/produtos')
  revalidatePath(`/operacional/produtos/${productId}`)
  return { success: true }
}

export async function deleteProductAction(productId: string) {
  const negado = await semAcesso('operacional.produtos')
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const admin = createAdminClient()
  const { error } = await admin.from('products').delete().eq('id', productId)

  if (error) return { error: error.message }
  revalidatePath('/operacional/produtos')
  return { success: true }
}
