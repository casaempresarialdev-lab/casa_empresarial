import { createAdminClient } from '@/lib/supabase/server'
import type { GrupoMenu, TipoPagina, TipoCampo } from '@/lib/menu-customizado/types'

export type CustomPage = {
  id: string
  company_id: string
  grupo: GrupoMenu
  tipo: TipoPagina
  nome: string
  ordem: number
  config: Record<string, unknown>
  link_publico_token: string | null
  created_at: string
  updated_at: string
}

export type CustomPageRecord = {
  id: string
  page_id: string
  etapa: string | null
  dados: Record<string, string>
  ordem: number
  via: string | null
  created_at: string
}

export type CustomPageFolder = { id: string; page_id: string; nome: string; ordem: number }
export type CustomPageDocument = { id: string; page_id: string; folder_id: string; nome: string; data_documento: string | null; arquivo_path: string | null; created_at: string }

/** Páginas customizadas da empresa, agrupadas por grupo do menu e ordenadas — usada no menu lateral */
export async function getPaginasPorGrupo(companyId: string): Promise<Record<GrupoMenu, { id: string; nome: string; tipo: TipoPagina }[]>> {
  const admin = createAdminClient()
  const vazio: Record<GrupoMenu, { id: string; nome: string; tipo: TipoPagina }[]> = {
    admin: [], financeiro: [], pessoas: [], operacional: [], marketing: [],
  }
  const { data } = await admin
    .from('custom_pages')
    .select('id, nome, tipo, grupo')
    .eq('company_id', companyId)
    .order('ordem', { ascending: true })
  for (const p of (data ?? []) as { id: string; nome: string; tipo: TipoPagina; grupo: GrupoMenu }[]) {
    vazio[p.grupo]?.push({ id: p.id, nome: p.nome, tipo: p.tipo })
  }
  return vazio
}

export async function getPagina(id: string, companyId: string): Promise<CustomPage | null> {
  const admin = createAdminClient()
  const { data } = await admin.from('custom_pages').select('*').eq('id', id).eq('company_id', companyId).maybeSingle()
  return data as unknown as CustomPage | null
}

export async function getRegistros(pageId: string): Promise<CustomPageRecord[]> {
  const admin = createAdminClient()
  const { data } = await admin.from('custom_page_records').select('*').eq('page_id', pageId).order('ordem', { ascending: true })
  return (data ?? []) as unknown as CustomPageRecord[]
}

export async function getPastasEDocumentos(pageId: string): Promise<{ pastas: CustomPageFolder[]; documentos: CustomPageDocument[] }> {
  const admin = createAdminClient()
  const [{ data: pastas }, { data: documentos }] = await Promise.all([
    admin.from('custom_page_folders').select('*').eq('page_id', pageId).order('ordem', { ascending: true }),
    admin.from('custom_page_documents').select('*').eq('page_id', pageId).order('created_at', { ascending: false }),
  ])
  return { pastas: (pastas ?? []) as unknown as CustomPageFolder[], documentos: (documentos ?? []) as unknown as CustomPageDocument[] }
}

export type PaginaParaIndicador = { id: string; nome: string; tipo: TipoPagina; campos: { id: string; nome: string; tipo: TipoCampo }[] }

/** Páginas de lista/kanban/form da empresa, com seus campos numéricos/moeda — para o painel escolher a fonte de um indicador */
export async function getPaginasParaIndicador(companyId: string): Promise<PaginaParaIndicador[]> {
  const admin = createAdminClient()
  const { data } = await admin
    .from('custom_pages')
    .select('id, nome, tipo, config')
    .eq('company_id', companyId)
    .in('tipo', ['lista', 'kanban', 'form'])
  return ((data ?? []) as { id: string; nome: string; tipo: TipoPagina; config: Record<string, unknown> }[]).map((p) => ({
    id: p.id,
    nome: p.nome,
    tipo: p.tipo,
    campos: (((p.config?.campos as { id: string; nome: string; tipo: TipoCampo }[] | undefined) ?? [])).filter((c) => c.tipo === 'n' || c.tipo === 'm'),
  }))
}
