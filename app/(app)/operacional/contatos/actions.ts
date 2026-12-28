'use server'

import { revalidatePath } from 'next/cache'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { semAcesso } from '@/lib/auth/acesso'

async function getAuthUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

function enderecoDoFormData(formData: FormData, prefixo: string) {
  const cep = (formData.get(`${prefixo}_cep`) as string)?.replace(/\D/g, '') || ''
  const logradouro = (formData.get(`${prefixo}_logradouro`) as string) || ''
  const numero = (formData.get(`${prefixo}_numero`) as string) || ''
  const complemento = (formData.get(`${prefixo}_complemento`) as string) || ''
  const bairro = (formData.get(`${prefixo}_bairro`) as string) || ''
  const cidade = (formData.get(`${prefixo}_cidade`) as string) || ''
  const uf = (formData.get(`${prefixo}_uf`) as string) || ''
  const codigo_ibge = (formData.get(`${prefixo}_codigo_ibge`) as string) || ''
  if (!cep && !logradouro && !cidade) return null
  return { cep, logradouro, numero, complemento, bairro, cidade, uf, codigo_ibge }
}

function parseContactFields(formData: FormData) {
  const mesmoEnderecoEntrega = formData.get('entrega_mesmo_endereco') !== 'false'
  const banco = (formData.get('banco') as string) || ''
  const agencia = (formData.get('agencia') as string) || ''
  const conta = (formData.get('conta') as string) || ''
  const tipo_conta = (formData.get('tipo_conta') as string) || ''
  const temDadosBancarios = banco || agencia || conta

  return {
    nome: formData.get('nome') as string,
    nome_fantasia: (formData.get('nome_fantasia') as string) || null,
    tipo: (formData.get('tipo') as string) || 'PF',
    papel: (formData.get('papel') as string) || 'ambos',
    cpf_cnpj: (formData.get('cpf_cnpj') as string)?.replace(/\D/g, '') || null,
    data_nascimento_abertura: (formData.get('data_nascimento_abertura') as string) || null,
    email: (formData.get('email') as string) || null,
    email_notas: (formData.get('email_notas') as string) || null,
    telefone: (formData.get('telefone') as string) || null,
    whatsapp: (formData.get('whatsapp') as string) || null,
    site: (formData.get('site') as string) || null,
    pessoa_contato: (formData.get('pessoa_contato') as string) || null,
    cargo_contato: (formData.get('cargo_contato') as string) || null,
    endereco: enderecoDoFormData(formData, 'endereco'),
    endereco_entrega: mesmoEnderecoEntrega ? null : enderecoDoFormData(formData, 'entrega'),
    pix: (formData.get('pix') as string) || null,
    dados_bancarios: temDadosBancarios ? { banco, agencia, conta, tipo_conta } : null,
    como_conheceu: (formData.get('como_conheceu') as string) || null,
    lgpd_autorizado: formData.get('lgpd_autorizado') === 'true',
    observacao: (formData.get('observacao') as string) || null,
  }
}

async function uploadFoto(admin: ReturnType<typeof createAdminClient>, companyId: string, contactId: string, fotoFile: File) {
  const ext = fotoFile.name.split('.').pop() || 'jpg'
  const path = `${companyId}/${contactId}.${ext}`
  const bytes = await fotoFile.arrayBuffer()
  const { error: uploadErr } = await admin.storage
    .from('contatos')
    .upload(path, bytes, { contentType: fotoFile.type, upsert: true })
  if (uploadErr) return
  const { data: urlData } = admin.storage.from('contatos').getPublicUrl(path)
  await admin.from('contacts').update({ foto_url: urlData.publicUrl }).eq('id', contactId)
}

export async function createContactAction(companyId: string, formData: FormData) {
  const negado = await semAcesso('operacional.contatos', companyId)
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const fields = parseContactFields(formData)
  if (!fields.nome) return { error: 'Nome é obrigatório.' }

  const admin = createAdminClient()
  const { data: inserted, error } = await admin
    .from('contacts')
    .insert({ company_id: companyId, ...fields })
    .select('id')
    .single()

  if (error) return { error: error.message }

  const fotoFile = formData.get('foto_file') as File
  if (fotoFile && fotoFile.size > 0) await uploadFoto(admin, companyId, inserted.id, fotoFile)

  revalidatePath('/operacional/contatos')
  return { success: true, id: inserted.id as string }
}

export async function updateContactAction(contactId: string, formData: FormData) {
  const negado = await semAcesso('operacional.contatos')
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const fields = parseContactFields(formData)
  if (!fields.nome) return { error: 'Nome é obrigatório.' }

  const admin = createAdminClient()
  const { data: existing, error: existingErr } = await admin.from('contacts').select('company_id').eq('id', contactId).single()
  if (existingErr || !existing) return { error: 'Contato não encontrado.' }

  const { error } = await admin.from('contacts').update(fields).eq('id', contactId)
  if (error) return { error: error.message }

  const fotoFile = formData.get('foto_file') as File
  if (fotoFile && fotoFile.size > 0) await uploadFoto(admin, existing.company_id, contactId, fotoFile)

  revalidatePath('/operacional/contatos')
  revalidatePath(`/operacional/contatos/${contactId}`)
  return { success: true }
}

export async function deleteContactAction(contactId: string) {
  const negado = await semAcesso('operacional.contatos')
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const admin = createAdminClient()
  const { error } = await admin.from('contacts').delete().eq('id', contactId)

  if (error) return { error: error.message }
  revalidatePath('/operacional/contatos')
  return { success: true }
}
