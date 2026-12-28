import { createAdminClient } from '@/lib/supabase/server'

// Leituras do Calendário Editorial: publicações (Agenda), ideias e registros mensais das redes.

export type ConteudoMarketing = {
  id: string
  company_id: string
  titulo: string
  objetivo: string | null
  data_publicacao: string | null
  status: 'ideia' | 'fazendo' | 'feito' | 'agendado' | 'publicado'
  formato: string | null
  fase: string | null
  canal: string | null
  created_at: string
  updated_at: string
}

export type IdeiaMarketing = {
  id: string
  company_id: string
  titulo: string
  status: string
  data: string | null
  dia_semana: string | null
  rede: string | null
  formato: string | null
  fase: string | null
  tipo_gancho: string | null
  gancho: string | null
  roteiro: string | null
  cta: string | null
  legenda: string | null
  link: string | null
  visualizacoes: number | null
  salvamentos: number | null
  compartilhamentos: number | null
  novos_seguidores: number | null
  analise: string | null
  estrategia: string | null
  objetivo: string | null
  comentarios: number | null
  visitas_perfil: number | null
  created_at: string
  updated_at: string
}

export type RegistroRede = {
  id: string
  company_id: string
  rede: string
  mes: string
  seguidores: number
  alcance: number | null
  engajamento: number | null
  comentarios: number | null
  curtidas: number | null
  created_at: string
}

export async function getConteudosMarketing(companyId: string): Promise<ConteudoMarketing[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('editorial_calendar')
    .select('*')
    .eq('company_id', companyId)
    .order('data_publicacao', { ascending: true })

  if (error) throw error
  return (data ?? []) as ConteudoMarketing[]
}

export async function getIdeiasMarketing(companyId: string): Promise<IdeiaMarketing[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('ideias_marketing')
    .select('*')
    .eq('company_id', companyId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as IdeiaMarketing[]
}

export async function getIdeiaById(id: string, companyId: string): Promise<IdeiaMarketing | null> {
  const admin = createAdminClient()
  const { data } = await admin.from('ideias_marketing').select('*').eq('id', id).eq('company_id', companyId).maybeSingle()
  return (data as IdeiaMarketing | null) ?? null
}

export async function getRegistrosRedes(companyId: string, rede?: string): Promise<RegistroRede[]> {
  const admin = createAdminClient()
  let q = admin.from('metricas_redes_sociais').select('*').eq('company_id', companyId)
  if (rede) q = q.eq('rede', rede)
  const { data, error } = await q.order('mes', { ascending: false })

  if (error) throw error
  return (data ?? []) as RegistroRede[]
}
