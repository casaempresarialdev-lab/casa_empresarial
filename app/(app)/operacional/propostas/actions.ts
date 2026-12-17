'use server'

import { randomUUID } from 'crypto'
import { revalidatePath } from 'next/cache'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { semAcesso } from '@/lib/auth/acesso'
import type { PropostaBloco } from '@/lib/propostas/types'

async function getAuthUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

/** id null = criar modelo novo */
export async function salvarModeloAction(companyId: string, id: string | null, formData: FormData) {
  const negado = await semAcesso('operacional.propostas', companyId)
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const nome = (formData.get('nome') as string)?.trim()
  if (!nome) return { error: 'Informe um nome para o modelo.' }

  let blocos: PropostaBloco[]
  try {
    blocos = JSON.parse(formData.get('blocos') as string)
  } catch {
    return { error: 'Blocos inválidos.' }
  }

  const admin = createAdminClient()

  if (id) {
    const { error } = await admin.from('proposal_templates').update({ nome, blocos }).eq('id', id).eq('company_id', companyId)
    if (error) return { error: error.message }
    revalidatePath('/operacional/propostas')
    revalidatePath(`/operacional/propostas/${id}`)
    return { success: true as const, id }
  }

  const { data: tpl, error } = await admin.from('proposal_templates').insert({ company_id: companyId, nome, blocos }).select('id').single()
  if (error) return { error: error.message }
  revalidatePath('/operacional/propostas')
  return { success: true as const, id: tpl.id as string }
}

export async function excluirModeloAction(companyId: string, id: string) {
  const negado = await semAcesso('operacional.propostas', companyId)
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const admin = createAdminClient()
  const { error } = await admin.from('proposal_templates').delete().eq('id', id).eq('company_id', companyId)
  if (error) return { error: error.message }

  revalidatePath('/operacional/propostas')
  return { success: true }
}

export async function duplicarModeloAction(companyId: string, id: string) {
  const negado = await semAcesso('operacional.propostas', companyId)
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const admin = createAdminClient()
  const { data: original, error: errBusca } = await admin
    .from('proposal_templates').select('nome, blocos').eq('id', id).eq('company_id', companyId).single()
  if (errBusca || !original) return { error: 'Modelo não encontrado.' }

  const { data: copia, error } = await admin.from('proposal_templates').insert({
    company_id: companyId,
    nome: `${original.nome} (cópia)`,
    blocos: original.blocos,
  }).select('id').single()
  if (error) return { error: error.message }

  revalidatePath('/operacional/propostas')
  return { success: true, id: copia.id as string }
}

/** Upload de imagem pra um bloco "imagem" — bucket logos (público), igual ao logo da empresa */
export async function uploadImagemBlocoAction(companyId: string, formData: FormData) {
  const negado = await semAcesso('operacional.propostas', companyId)
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const file = formData.get('arquivo') as File
  if (!file || file.size === 0) return { error: 'Selecione uma imagem.' }
  if (file.size > 5 * 1024 * 1024) return { error: 'A imagem precisa ter até 5 MB.' }

  const ext = file.name.split('.').pop()?.toLowerCase() || 'png'
  const path = `propostas/${companyId}/${randomUUID()}.${ext}`
  const bytes = await file.arrayBuffer()

  const admin = createAdminClient()
  const { error } = await admin.storage.from('logos').upload(path, bytes, { contentType: file.type })
  if (error) return { error: error.message }

  const { data } = admin.storage.from('logos').getPublicUrl(path)
  return { url: data.publicUrl }
}
