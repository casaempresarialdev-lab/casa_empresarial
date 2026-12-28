'use server'

import { revalidatePath } from 'next/cache'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { semAcesso } from '@/lib/auth/acesso'
import { CED_STATUS, ehRedeCed } from '@/lib/marketing/calendario'

// Calendário Editorial (protótipo do Rodrigo): publicações da Agenda, ideias e registros mensais das redes.
// Tudo fica sob a permissão marketing.calendario.

type Resultado = { error: string } | { success: true; id?: string }

const MIGRATION = 'Execute a migration 20261227000135_calendario_editorial_prototipo.sql no Supabase e tente de novo.'

function erroBanco(error: { code?: string; message: string }): { error: string } {
  if (error.code === 'PGRST204' || error.code === '42703' || error.code === '23514') return { error: MIGRATION }
  if (error.code === '23505') return { error: 'Já existe um registro desta rede neste mês. Edite o registro existente.' }
  return { error: error.message }
}

async function liberado(companyId: string) {
  const negado = await semAcesso('marketing.calendario', companyId)
  if (negado) return negado
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }
  return null
}

const txt = (fd: FormData, k: string) => ((fd.get(k) as string | null) ?? '').trim() || null
const num = (fd: FormData, k: string) => {
  const v = ((fd.get(k) as string | null) ?? '').replace(/\D/g, '')
  return v === '' ? null : parseInt(v, 10)
}
const statusValido = (s: string | null) => (s && CED_STATUS.some((x) => x.id === s) ? s : 'ideia')

function revalidar() {
  revalidatePath('/marketing/calendario', 'layout')
  revalidatePath('/marketing')
}

// ------------------------------------------------------------------
// Publicações (aba Agenda)
// ------------------------------------------------------------------
function camposPublicacao(fd: FormData) {
  return {
    titulo: txt(fd, 'titulo'),
    data_publicacao: txt(fd, 'data_publicacao'),
    formato: txt(fd, 'formato'),
    canal: txt(fd, 'canal'),
    fase: txt(fd, 'fase'),
    status: statusValido(txt(fd, 'status')),
  }
}

function validaPublicacao(c: ReturnType<typeof camposPublicacao>) {
  if (!c.titulo) return 'Informe o título.'
  if (!c.data_publicacao) return 'Informe a data.'
  return null
}

export async function salvarPublicacaoAction(companyId: string, id: string | null, fd: FormData): Promise<Resultado> {
  const negado = await liberado(companyId)
  if (negado) return negado
  const c = camposPublicacao(fd)
  const msg = validaPublicacao(c)
  if (msg) return { error: msg }

  const admin = createAdminClient()
  if (id) {
    const { error } = await admin.from('editorial_calendar').update(c).eq('id', id).eq('company_id', companyId)
    if (error) return erroBanco(error)
    revalidar()
    return { success: true, id }
  }
  const { data, error } = await admin.from('editorial_calendar').insert({ company_id: companyId, ...c }).select('id').single()
  if (error) return erroBanco(error)
  revalidar()
  return { success: true, id: data.id }
}

/** Muda o status direto na lista do dia */
export async function mudarStatusPublicacaoAction(companyId: string, id: string, status: string): Promise<Resultado> {
  const negado = await liberado(companyId)
  if (negado) return negado
  if (!CED_STATUS.some((s) => s.id === status)) return { error: 'Status inválido.' }
  const admin = createAdminClient()
  const { error } = await admin.from('editorial_calendar').update({ status }).eq('id', id).eq('company_id', companyId)
  if (error) return erroBanco(error)
  revalidar()
  return { success: true }
}

export async function excluirPublicacaoAction(companyId: string, id: string): Promise<Resultado> {
  const negado = await liberado(companyId)
  if (negado) return negado
  const admin = createAdminClient()
  const { error } = await admin.from('editorial_calendar').delete().eq('id', id).eq('company_id', companyId)
  if (error) return erroBanco(error)
  revalidar()
  return { success: true }
}

/** Agendar ideia: cria a publicação na Agenda; a ideia continua em Ideias, com status Agendado e a data */
export async function agendarIdeiaAction(companyId: string, ideiaId: string, fd: FormData): Promise<Resultado> {
  const negado = await liberado(companyId)
  if (negado) return negado
  const c = camposPublicacao(fd)
  const msg = validaPublicacao(c)
  if (msg) return { error: msg }

  const admin = createAdminClient()
  const { data, error } = await admin.from('editorial_calendar').insert({ company_id: companyId, ...c }).select('id').single()
  if (error) return erroBanco(error)
  const { error: e2 } = await admin.from('ideias_marketing')
    .update({ status: 'agendado', data: c.data_publicacao })
    .eq('id', ideiaId).eq('company_id', companyId)
  if (e2) return erroBanco(e2)
  revalidar()
  return { success: true, id: data.id }
}

// ------------------------------------------------------------------
// Ideias
// ------------------------------------------------------------------
function camposIdeia(fd: FormData) {
  return {
    titulo: txt(fd, 'titulo'),
    status: statusValido(txt(fd, 'status')),
    data: txt(fd, 'data'),
    dia_semana: txt(fd, 'dia_semana'),
    rede: txt(fd, 'rede'),
    formato: txt(fd, 'formato'),
    fase: txt(fd, 'fase'),
    tipo_gancho: txt(fd, 'tipo_gancho'),
    gancho: txt(fd, 'gancho'),
    roteiro: txt(fd, 'roteiro'),
    cta: txt(fd, 'cta'),
    legenda: txt(fd, 'legenda'),
    link: txt(fd, 'link'),
    visualizacoes: num(fd, 'visualizacoes'),
    salvamentos: num(fd, 'salvamentos'),
    compartilhamentos: num(fd, 'compartilhamentos'),
    novos_seguidores: num(fd, 'novos_seguidores'),
    analise: txt(fd, 'analise'),
    estrategia: txt(fd, 'estrategia'),
    objetivo: txt(fd, 'objetivo'),
    comentarios: num(fd, 'comentarios'),
    visitas_perfil: num(fd, 'visitas_perfil'),
  }
}

export async function salvarIdeiaAction(companyId: string, id: string | null, fd: FormData): Promise<Resultado> {
  const negado = await liberado(companyId)
  if (negado) return negado
  const c = camposIdeia(fd)
  if (!c.titulo) return { error: 'Informe o tema.' }
  if (c.link && !/^https?:\/\/\S+$/.test(c.link)) return { error: 'Link do post: use um endereço que comece com http:// ou https://.' }

  const admin = createAdminClient()
  if (id) {
    const { error } = await admin.from('ideias_marketing').update(c).eq('id', id).eq('company_id', companyId)
    if (error) return erroBanco(error)
    revalidar()
    return { success: true, id }
  }
  const { data, error } = await admin.from('ideias_marketing').insert({ company_id: companyId, ...c }).select('id').single()
  if (error) return erroBanco(error)
  revalidar()
  return { success: true, id: data.id }
}

export async function excluirIdeiaAction(companyId: string, id: string): Promise<Resultado> {
  const negado = await liberado(companyId)
  if (negado) return negado
  const admin = createAdminClient()
  const { error } = await admin.from('ideias_marketing').delete().eq('id', id).eq('company_id', companyId)
  if (error) return erroBanco(error)
  revalidar()
  return { success: true }
}

// ------------------------------------------------------------------
// Redes sociais: um registro por rede e mês
// ------------------------------------------------------------------
export async function salvarRegistroRedeAction(companyId: string, id: string | null, fd: FormData): Promise<Resultado> {
  const negado = await liberado(companyId)
  if (negado) return negado
  const rede = txt(fd, 'rede')
  const mes = txt(fd, 'mes') // 'AAAA-MM'
  const seguidores = num(fd, 'seguidores')
  const faltam = [!rede && 'Rede', !mes && 'Mês', seguidores == null && 'Seguidores'].filter(Boolean)
  if (faltam.length) return { error: `Preencha: ${faltam.join(', ')}.` }
  if (!ehRedeCed(rede!)) return { error: 'Rede inválida.' }

  const c = {
    rede,
    mes: `${mes!.slice(0, 7)}-01`,
    seguidores,
    alcance: num(fd, 'alcance'),
    engajamento: num(fd, 'engajamento'),
    comentarios: num(fd, 'comentarios'),
    curtidas: num(fd, 'curtidas'),
  }

  const admin = createAdminClient()
  const { error } = id
    ? await admin.from('metricas_redes_sociais').update(c).eq('id', id).eq('company_id', companyId)
    : await admin.from('metricas_redes_sociais').insert({ company_id: companyId, ...c })
  if (error) return erroBanco(error)
  revalidar()
  return { success: true }
}

export async function excluirRegistroRedeAction(companyId: string, id: string): Promise<Resultado> {
  const negado = await liberado(companyId)
  if (negado) return negado
  const admin = createAdminClient()
  const { error } = await admin.from('metricas_redes_sociais').delete().eq('id', id).eq('company_id', companyId)
  if (error) return erroBanco(error)
  revalidar()
  return { success: true }
}
