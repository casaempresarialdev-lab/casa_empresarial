'use server'

import { revalidatePath } from 'next/cache'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { semAcesso } from '@/lib/auth/acesso'
import { GRUPO_DASHBOARD_KEY, configPadrao, type GrupoMenu, type TipoPagina, type CampoCustomizado } from '@/lib/menu-customizado/types'
import {
  criarPaginaSchema, renomearPaginaSchema, configListaSchema, configKanbanSchema, configPainelSchema, configTextoSchema,
} from '@/lib/validations/pagina-customizada'

type Admin = ReturnType<typeof createAdminClient>

async function getAuthUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

async function semAcessoGrupo(grupo: GrupoMenu, companyId: string) {
  return semAcesso(GRUPO_DASHBOARD_KEY[grupo], companyId)
}

async function getPaginaOuErro(admin: Admin, id: string, companyId: string) {
  const { data } = await admin.from('custom_pages').select('*').eq('id', id).eq('company_id', companyId).maybeSingle()
  if (!data) return { error: 'Página não encontrada.' } as const
  return { pagina: data as { id: string; grupo: GrupoMenu; tipo: TipoPagina; config: Record<string, unknown>; link_publico_token: string | null } } as const
}

export async function criarPaginaAction(companyId: string, grupo: GrupoMenu, tipo: TipoPagina, nome: string): Promise<{ id?: string; error?: string }> {
  const negado = await semAcessoGrupo(grupo, companyId)
  if (negado) return negado

  const parsed = criarPaginaSchema.safeParse({ grupo, tipo, nome })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const admin = createAdminClient()
  const { data: ultima } = await admin.from('custom_pages').select('ordem').eq('company_id', companyId).eq('grupo', grupo).order('ordem', { ascending: false }).limit(1).maybeSingle()
  const ordem = (ultima?.ordem ?? -1) + 1

  const { data, error } = await admin.from('custom_pages').insert({
    company_id: companyId, grupo, tipo, nome: parsed.data.nome, ordem, config: configPadrao(tipo),
  }).select('id').single()
  if (error) return { error: error.message }

  revalidatePath('/', 'layout')
  return { id: data.id }
}

export async function renomearPaginaAction(id: string, companyId: string, nome: string): Promise<{ error?: string }> {
  const admin = createAdminClient()
  const r = await getPaginaOuErro(admin, id, companyId)
  if ('error' in r) return r
  const negado = await semAcessoGrupo(r.pagina.grupo, companyId)
  if (negado) return negado

  const parsed = renomearPaginaSchema.safeParse({ nome })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }

  const { error } = await admin.from('custom_pages').update({ nome: parsed.data.nome }).eq('id', id).eq('company_id', companyId)
  if (error) return { error: error.message }
  revalidatePath('/', 'layout')
  return {}
}

export async function excluirPaginaAction(id: string, companyId: string): Promise<{ error?: string }> {
  const admin = createAdminClient()
  const r = await getPaginaOuErro(admin, id, companyId)
  if ('error' in r) return r
  const negado = await semAcessoGrupo(r.pagina.grupo, companyId)
  if (negado) return negado

  if (r.pagina.tipo === 'docs') {
    const { data: docs } = await admin.from('custom_page_documents').select('arquivo_path').eq('page_id', id)
    const paths = (docs ?? []).map((d) => d.arquivo_path).filter((p): p is string => !!p)
    if (paths.length) await admin.storage.from('documentos').remove(paths)
  }

  const { error } = await admin.from('custom_pages').delete().eq('id', id).eq('company_id', companyId)
  if (error) return { error: error.message }
  revalidatePath('/', 'layout')
  return {}
}

export async function reordenarPaginasAction(companyId: string, grupo: GrupoMenu, idsNaNovaOrdem: string[]): Promise<{ error?: string }> {
  const negado = await semAcessoGrupo(grupo, companyId)
  if (negado) return negado

  const admin = createAdminClient()
  const resultados = await Promise.all(idsNaNovaOrdem.map((id, ordem) =>
    admin.from('custom_pages').update({ ordem }).eq('id', id).eq('company_id', companyId).eq('grupo', grupo)
  ))
  const falhou = resultados.find((r) => r.error)
  if (falhou?.error) return { error: falhou.error.message }
  revalidatePath('/', 'layout')
  return {}
}

export async function salvarConfigAction(id: string, companyId: string, config: unknown): Promise<{ error?: string }> {
  const admin = createAdminClient()
  const r = await getPaginaOuErro(admin, id, companyId)
  if ('error' in r) return r
  const negado = await semAcessoGrupo(r.pagina.grupo, companyId)
  if (negado) return negado

  const schema = { lista: configListaSchema, form: configListaSchema, kanban: configKanbanSchema, painel: configPainelSchema, texto: configTextoSchema }[r.pagina.tipo as 'lista' | 'form' | 'kanban' | 'painel' | 'texto']
  if (!schema) return { error: 'Este tipo de página não tem configuração.' }
  const parsed = schema.safeParse(config)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }

  const { error } = await admin.from('custom_pages').update({ config: parsed.data }).eq('id', id).eq('company_id', companyId)
  if (error) return { error: error.message }
  revalidatePath(`/paginas/${id}`)
  return {}
}

export async function gerarLinkPublicoAction(id: string, companyId: string): Promise<{ token?: string; error?: string }> {
  const admin = createAdminClient()
  const r = await getPaginaOuErro(admin, id, companyId)
  if ('error' in r) return r
  const negado = await semAcessoGrupo(r.pagina.grupo, companyId)
  if (negado) return negado
  if (r.pagina.tipo !== 'form') return { error: 'Só formulários têm link público.' }

  const token = crypto.randomUUID()
  const { error } = await admin.from('custom_pages').update({ link_publico_token: token }).eq('id', id).eq('company_id', companyId)
  if (error) return { error: error.message }
  revalidatePath(`/paginas/${id}`)
  return { token }
}

export async function removerLinkPublicoAction(id: string, companyId: string): Promise<{ error?: string }> {
  const admin = createAdminClient()
  const r = await getPaginaOuErro(admin, id, companyId)
  if ('error' in r) return r
  const negado = await semAcessoGrupo(r.pagina.grupo, companyId)
  if (negado) return negado

  const { error } = await admin.from('custom_pages').update({ link_publico_token: null }).eq('id', id).eq('company_id', companyId)
  if (error) return { error: error.message }
  revalidatePath(`/paginas/${id}`)
  return {}
}

export async function criarRegistroAction(pageId: string, companyId: string, dados: Record<string, string>, etapa?: string): Promise<{ error?: string }> {
  const admin = createAdminClient()
  const r = await getPaginaOuErro(admin, pageId, companyId)
  if ('error' in r) return r
  const negado = await semAcessoGrupo(r.pagina.grupo, companyId)
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const { data: ultima } = await admin.from('custom_page_records').select('ordem').eq('page_id', pageId).order('ordem', { ascending: false }).limit(1).maybeSingle()
  const ordem = (ultima?.ordem ?? -1) + 1

  const { error } = await admin.from('custom_page_records').insert({ page_id: pageId, company_id: companyId, dados, etapa: etapa ?? null, ordem, created_by: user.id })
  if (error) return { error: error.message }
  revalidatePath(`/paginas/${pageId}`)
  return {}
}

export async function editarRegistroAction(recordId: string, companyId: string, dados: Record<string, string>): Promise<{ error?: string }> {
  const admin = createAdminClient()
  const { data: registro } = await admin.from('custom_page_records').select('page_id, custom_pages!inner(grupo)').eq('id', recordId).eq('company_id', companyId).maybeSingle()
  if (!registro) return { error: 'Registro não encontrado.' }
  const grupo = (registro as unknown as { custom_pages: { grupo: GrupoMenu } }).custom_pages.grupo
  const negado = await semAcessoGrupo(grupo, companyId)
  if (negado) return negado

  const { error } = await admin.from('custom_page_records').update({ dados }).eq('id', recordId).eq('company_id', companyId)
  if (error) return { error: error.message }
  revalidatePath(`/paginas/${registro.page_id}`)
  return {}
}

export async function excluirRegistroAction(recordId: string, companyId: string): Promise<{ error?: string }> {
  const admin = createAdminClient()
  const { data: registro } = await admin.from('custom_page_records').select('page_id, custom_pages!inner(grupo)').eq('id', recordId).eq('company_id', companyId).maybeSingle()
  if (!registro) return { error: 'Registro não encontrado.' }
  const grupo = (registro as unknown as { custom_pages: { grupo: GrupoMenu } }).custom_pages.grupo
  const negado = await semAcessoGrupo(grupo, companyId)
  if (negado) return negado

  const { error } = await admin.from('custom_page_records').delete().eq('id', recordId).eq('company_id', companyId)
  if (error) return { error: error.message }
  revalidatePath(`/paginas/${registro.page_id}`)
  return {}
}

export async function moverCartaoAction(recordId: string, companyId: string, novaEtapa: string): Promise<{ error?: string }> {
  const admin = createAdminClient()
  const { data: registro } = await admin.from('custom_page_records').select('page_id, custom_pages!inner(grupo)').eq('id', recordId).eq('company_id', companyId).maybeSingle()
  if (!registro) return { error: 'Registro não encontrado.' }
  const grupo = (registro as unknown as { custom_pages: { grupo: GrupoMenu } }).custom_pages.grupo
  const negado = await semAcessoGrupo(grupo, companyId)
  if (negado) return negado

  const { error } = await admin.from('custom_page_records').update({ etapa: novaEtapa }).eq('id', recordId).eq('company_id', companyId)
  if (error) return { error: error.message }
  revalidatePath(`/paginas/${registro.page_id}`)
  return {}
}

export async function reordenarRegistrosAction(companyId: string, pageId: string, ids: string[]): Promise<{ error?: string }> {
  const admin = createAdminClient()
  const r = await getPaginaOuErro(admin, pageId, companyId)
  if ('error' in r) return r
  const negado = await semAcessoGrupo(r.pagina.grupo, companyId)
  if (negado) return negado

  const resultados = await Promise.all(ids.map((id, ordem) => admin.from('custom_page_records').update({ ordem }).eq('id', id).eq('company_id', companyId)))
  const falhou = resultados.find((x) => x.error)
  if (falhou?.error) return { error: falhou.error.message }
  revalidatePath(`/paginas/${pageId}`)
  return {}
}

export async function criarPastaAction(pageId: string, companyId: string, nome: string): Promise<{ error?: string }> {
  const admin = createAdminClient()
  const r = await getPaginaOuErro(admin, pageId, companyId)
  if ('error' in r) return r
  const negado = await semAcessoGrupo(r.pagina.grupo, companyId)
  if (negado) return negado

  const nomeLimpo = nome.trim()
  if (!nomeLimpo) return { error: 'Informe o nome da pasta.' }

  const { data: ultima } = await admin.from('custom_page_folders').select('ordem').eq('page_id', pageId).order('ordem', { ascending: false }).limit(1).maybeSingle()
  const { error } = await admin.from('custom_page_folders').insert({ page_id: pageId, company_id: companyId, nome: nomeLimpo, ordem: (ultima?.ordem ?? -1) + 1 })
  if (error) return { error: error.message }
  revalidatePath(`/paginas/${pageId}`)
  return {}
}

export async function renomearPastaAction(folderId: string, companyId: string, nome: string): Promise<{ error?: string }> {
  const admin = createAdminClient()
  const { data: pasta } = await admin.from('custom_page_folders').select('page_id, custom_pages!inner(grupo)').eq('id', folderId).eq('company_id', companyId).maybeSingle()
  if (!pasta) return { error: 'Pasta não encontrada.' }
  const grupo = (pasta as unknown as { custom_pages: { grupo: GrupoMenu } }).custom_pages.grupo
  const negado = await semAcessoGrupo(grupo, companyId)
  if (negado) return negado

  const nomeLimpo = nome.trim()
  if (!nomeLimpo) return { error: 'Informe o nome da pasta.' }
  const { error } = await admin.from('custom_page_folders').update({ nome: nomeLimpo }).eq('id', folderId).eq('company_id', companyId)
  if (error) return { error: error.message }
  revalidatePath(`/paginas/${pasta.page_id}`)
  return {}
}

export async function excluirPastaAction(folderId: string, companyId: string): Promise<{ error?: string }> {
  const admin = createAdminClient()
  const { data: pasta } = await admin.from('custom_page_folders').select('page_id, custom_pages!inner(grupo)').eq('id', folderId).eq('company_id', companyId).maybeSingle()
  if (!pasta) return { error: 'Pasta não encontrada.' }
  const grupo = (pasta as unknown as { custom_pages: { grupo: GrupoMenu } }).custom_pages.grupo
  const negado = await semAcessoGrupo(grupo, companyId)
  if (negado) return negado

  const { data: docs } = await admin.from('custom_page_documents').select('arquivo_path').eq('folder_id', folderId)
  const paths = (docs ?? []).map((d) => d.arquivo_path).filter((p): p is string => !!p)
  if (paths.length) await admin.storage.from('documentos').remove(paths)

  const { error } = await admin.from('custom_page_folders').delete().eq('id', folderId).eq('company_id', companyId)
  if (error) return { error: error.message }
  revalidatePath(`/paginas/${pasta.page_id}`)
  return {}
}

export async function enviarDocumentoAction(pageId: string, companyId: string, formData: FormData): Promise<{ error?: string }> {
  const admin = createAdminClient()
  const r = await getPaginaOuErro(admin, pageId, companyId)
  if ('error' in r) return r
  const negado = await semAcessoGrupo(r.pagina.grupo, companyId)
  if (negado) return negado

  const folderId = formData.get('folder_id') as string
  const nome = ((formData.get('nome') as string) || '').trim()
  const dataDocumento = (formData.get('data_documento') as string) || null
  const file = formData.get('file') as File | null
  if (!folderId) return { error: 'Escolha a pasta.' }
  if (!nome) return { error: 'Informe o nome do documento.' }

  let arquivoPath: string | null = null
  if (file && file.size > 0) {
    if (file.size > 50 * 1024 * 1024) return { error: 'Arquivo muito grande. Máximo: 50 MB.' }
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    arquivoPath = `custom-pages/${pageId}/${Date.now()}_${safeName}`
    const bytes = await file.arrayBuffer()
    const { error: uploadErr } = await admin.storage.from('documentos').upload(arquivoPath, bytes, { contentType: file.type || 'application/octet-stream', upsert: false })
    if (uploadErr) return { error: `Erro no upload: ${uploadErr.message}` }
  }

  const { error } = await admin.from('custom_page_documents').insert({
    page_id: pageId, folder_id: folderId, company_id: companyId, nome, data_documento: dataDocumento, arquivo_path: arquivoPath,
  })
  if (error) {
    if (arquivoPath) await admin.storage.from('documentos').remove([arquivoPath])
    return { error: error.message }
  }
  revalidatePath(`/paginas/${pageId}`)
  return {}
}

export async function editarDocumentoAction(docId: string, companyId: string, formData: FormData): Promise<{ error?: string }> {
  const admin = createAdminClient()
  const { data: doc } = await admin.from('custom_page_documents').select('page_id, custom_pages!inner(grupo)').eq('id', docId).eq('company_id', companyId).maybeSingle()
  if (!doc) return { error: 'Documento não encontrado.' }
  const grupo = (doc as unknown as { custom_pages: { grupo: GrupoMenu } }).custom_pages.grupo
  const negado = await semAcessoGrupo(grupo, companyId)
  if (negado) return negado

  const nome = ((formData.get('nome') as string) || '').trim()
  const dataDocumento = (formData.get('data_documento') as string) || null
  const folderId = formData.get('folder_id') as string
  if (!nome) return { error: 'Informe o nome do documento.' }

  const { error } = await admin.from('custom_page_documents').update({ nome, data_documento: dataDocumento, ...(folderId ? { folder_id: folderId } : {}) }).eq('id', docId).eq('company_id', companyId)
  if (error) return { error: error.message }
  revalidatePath(`/paginas/${doc.page_id}`)
  return {}
}

export async function excluirDocumentoAction(docId: string, companyId: string): Promise<{ error?: string }> {
  const admin = createAdminClient()
  const { data: doc } = await admin.from('custom_page_documents').select('page_id, arquivo_path, custom_pages!inner(grupo)').eq('id', docId).eq('company_id', companyId).maybeSingle()
  if (!doc) return { error: 'Documento não encontrado.' }
  const grupo = (doc as unknown as { custom_pages: { grupo: GrupoMenu } }).custom_pages.grupo
  const negado = await semAcessoGrupo(grupo, companyId)
  if (negado) return negado

  const { error } = await admin.from('custom_page_documents').delete().eq('id', docId).eq('company_id', companyId)
  if (error) return { error: error.message }
  if (doc.arquivo_path) await admin.storage.from('documentos').remove([doc.arquivo_path])
  revalidatePath(`/paginas/${doc.page_id}`)
  return {}
}

export async function getSignedUrlDocumentoAction(docId: string, companyId: string): Promise<{ url?: string; error?: string }> {
  const admin = createAdminClient()
  const { data: doc } = await admin.from('custom_page_documents').select('arquivo_path, nome, custom_pages!inner(grupo)').eq('id', docId).eq('company_id', companyId).maybeSingle()
  if (!doc) return { error: 'Documento não encontrado.' }
  const grupo = (doc as unknown as { custom_pages: { grupo: GrupoMenu } }).custom_pages.grupo
  const negado = await semAcessoGrupo(grupo, companyId)
  if (negado) return negado
  if (!doc.arquivo_path) return { error: 'Este documento não tem arquivo anexado.' }

  const { data, error } = await admin.storage.from('documentos').createSignedUrl(doc.arquivo_path, 3600)
  if (error) return { error: error.message }
  return { url: data.signedUrl }
}

/** Resposta pública de formulário (sem login) — usada pela rota /formulario/[token] */
export async function enviarRespostaPublicaAction(token: string, dados: Record<string, string>): Promise<{ success?: true; error?: string }> {
  const admin = createAdminClient()
  const { data: pagina } = await admin.from('custom_pages').select('id, company_id, tipo, config').eq('link_publico_token', token).maybeSingle()
  if (!pagina || pagina.tipo !== 'form') return { error: 'Formulário não encontrado.' }

  const campos = ((pagina.config as { campos?: CampoCustomizado[] })?.campos ?? [])
  for (const campo of campos) {
    if (campo.obrigatorio && !dados[campo.id]?.trim()) return { error: `Preencha o campo "${campo.nome}".` }
  }

  const { data: ultima } = await admin.from('custom_page_records').select('ordem').eq('page_id', pagina.id).order('ordem', { ascending: false }).limit(1).maybeSingle()
  const { error } = await admin.from('custom_page_records').insert({
    page_id: pagina.id, company_id: pagina.company_id, dados, ordem: (ultima?.ordem ?? -1) + 1, via: 'link', created_by: null,
  })
  if (error) return { error: error.message }
  return { success: true }
}
