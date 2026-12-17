'use server'

import { cookies, headers } from 'next/headers'
import { getAvisosSistema, marcarAvisosSistemaVistos, type AvisoSistema } from '@/lib/notificacoes'
import { revalidatePath } from 'next/cache'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { eventoSchema, mesmaRegra, SEM_REPETICAO, type EventoData, type Regra } from '@/lib/validations/evento'
import { criarOcorrencias, datasDaRegra, diaAnterior, diaNoFuso, horizonte } from '@/lib/calendario-series'
import { enviarAvisosEventos, enviarConviteEvento, enviarAgendaCompartilhada } from '@/lib/eventos-email'
import { findUserIdByEmail } from '@/lib/invitations'
import { avancarLeadPorReuniao, reverterLeadSemReuniao } from '@/lib/crm/avancar'
import {
  EVENTO_COLS, horaAviso, normalizarEvento, getAvisosCalendario, getProximoAvisoConvite,
  type Evento, type Pessoa, type AvisoCalendario, type StatusConvite,
} from './queries'
import { getAvisosCompartilhamento, type AvisoCompartilhamento } from '../cofre-de-senhas/queries'

// Eventos do calendário: só o dono altera o evento (profile_id); convidados só respondem o próprio convite

export type ResumoNotificacoes = {
  /** Avisos de eventos que já chegaram (não concluídos) */
  avisos: Evento[]
  /** Credenciais do cofre compartilhadas com o usuário */
  compartilhamentos: AvisoCompartilhamento[]
  /** Convites recebidos, avisos de eventos para os quais fui convidado e agendas compartilhadas comigo */
  calendario: AvisoCalendario[]
  /** Pedidos e decisões de Pessoas (ponto, atestados, férias) na empresa ativa */
  sistema: AvisoSistema[]
  naoVistos: number
  proximoAvisoEm: string | null
}
const RESUMO_VAZIO: ResumoNotificacoes = { avisos: [], compartilhamentos: [], calendario: [], sistema: [], naoVistos: 0, proximoAvisoEm: null }

/** Editar/excluir um evento repetido: só ele ou ele e os próximos da série */
export type Escopo = 'este' | 'proximos'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

async function getAuthUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

async function getAppUrl() {
  const hdrs = await headers()
  const host = hdrs.get('host') ?? 'localhost:3000'
  const proto = hdrs.get('x-forwarded-proto') ?? 'http'
  return `${proto}://${host}`
}

type Admin = ReturnType<typeof createAdminClient>

// Campos do evento (a regra de repetição é tratada à parte)
function campos(d: EventoData) {
  return {
    titulo: d.titulo.trim(),
    descricao: d.descricao?.trim() || null,
    duracao_min: d.duracao_min,
    notificar: d.notificar,
    antecedencia_min: d.notificar ? d.antecedencia_min : 0,
    notificar_email: d.notificar && d.notificar_email,
    // Presencial, online ou os dois (híbrido)
    local: d.local?.trim() || null,
    link_reuniao: d.link_reuniao?.trim() || null,
  }
}

/** Regra de repetição do formulário */
function regraDe(d: EventoData): Regra {
  if (d.recorrencia === 'nenhuma') return SEM_REPETICAO
  return {
    recorrencia: d.recorrencia,
    intervalo: d.intervalo ?? 1,
    dias_semana: d.recorrencia === 'semanal' ? [...new Set(d.dias_semana ?? [])].sort((a, b) => a - b) : null,
    // Termina numa data ou após N ocorrências (um ou outro)
    recorrencia_ate: d.ocorrencias ? null : d.recorrencia_ate ?? null,
    ocorrencias: d.ocorrencias ?? null,
  }
}

/** Regra gravada num evento */
const regraDoEvento = (e: { recorrencia?: Regra['recorrencia']; intervalo?: number | null; dias_semana?: number[] | null; recorrencia_ate?: string | null; ocorrencias?: number | null }): Regra => ({
  recorrencia: e.recorrencia ?? null,
  intervalo: e.intervalo ?? 1,
  dias_semana: e.dias_semana ?? null,
  recorrencia_ate: e.recorrencia_ate ?? null,
  ocorrencias: e.ocorrencias ?? null,
})

/** E-mails dos convidados → usuários do sistema (erro se algum não existir ou for o próprio usuário) */
async function resolverConvidados(admin: Admin, emails: string[], meuEmail?: string): Promise<{ lista?: { id: string; email: string }[]; error?: string }> {
  const unicos = [...new Set(emails.map((e) => e.trim().toLowerCase()))]
  const lista: { id: string; email: string }[] = []
  for (const email of unicos) {
    if (email === meuEmail?.toLowerCase()) continue // o dono já está no evento
    const id = await findUserIdByEmail(admin, email)
    if (!id) return { error: `Não encontramos um usuário da Casa Empresarial com o e-mail ${email}.` }
    lista.push({ id, email })
  }
  return { lista }
}

async function nomeDe(admin: Admin, profileId: string) {
  const { data } = await admin.from('profiles').select('name').eq('id', profileId).maybeSingle()
  return data?.name || 'Um usuário'
}

/** Manda o convite por e-mail e devolve quantos saíram (o evento já está salvo de qualquer forma) */
async function convidarPorEmail(admin: Admin, donoId: string, emails: string[], eventoId: string, evento: Parameters<typeof enviarConviteEvento>[0]['evento']) {
  if (!emails.length) return { enviados: 0, falhas: 0 }
  const resultados = await enviarConviteEvento({
    para: emails,
    donoNome: await nomeDe(admin, donoId),
    link: `${await getAppUrl()}/dashboard?evento=${eventoId}`,
    evento,
  })
  const enviados = resultados.filter((r) => r.status === 'enviado').length
  return { enviados, falhas: resultados.length - enviados }
}

/**
 * Começa uma série a partir de um evento já salvo (a primeira ocorrência): registra a regra
 * e cria as próximas ocorrências até o horizonte, com os mesmos convidados.
 */
async function iniciarSerie(admin: Admin, primeira: Record<string, unknown> & { id: string; data_hora: string; profile_id: string }, regra: Regra, convidados: { id: string; email: string }[]) {
  const limite = horizonte()
  const { data: serie, error } = await admin.from('reminder_series').insert({
    profile_id: primeira.profile_id,
    recorrencia: regra.recorrencia,
    intervalo: regra.intervalo,
    dias_semana: regra.dias_semana,
    inicio: primeira.data_hora,
    ate: regra.recorrencia_ate,
    ocorrencias: regra.ocorrencias,
    gerado_ate: limite.toISOString(),
  }).select('id').single()
  if (error || !serie) return { error: error?.message ?? 'Não foi possível criar a repetição.' }

  const camposRegra = {
    serie_id: serie.id, recorrencia: regra.recorrencia, intervalo: regra.intervalo, dias_semana: regra.dias_semana,
    recorrencia_ate: regra.recorrencia_ate, ocorrencias: regra.ocorrencias,
  }
  await admin.from('reminders').update(camposRegra).eq('id', primeira.id)
  // "Após N ocorrências": a primeira já conta
  const datas = datasDaRegra(new Date(primeira.data_hora), regra, { depoisDe: new Date(primeira.data_hora), ate: limite, max: regra.ocorrencias ? regra.ocorrencias - 1 : undefined })
  const r = await criarOcorrencias(admin, { ...primeira, ...camposRegra }, datas, convidados.map((c) => ({ profile_id: c.id, email: c.email })))
  if (r.error) return { error: r.error }
  await admin.from('reminder_series').update({ geradas: 1 + r.ids.length }).eq('id', serie.id)
  return { ocorrencias: 1 + r.ids.length }
}

/**
 * Encerra a série antes deste evento: apaga as ocorrências seguintes e a regra passa a terminar no dia anterior.
 * Usado ao mudar a repetição (a nova vale daqui em diante) e ao excluir "este e os próximos".
 */
async function encerrarSerieAntes(admin: Admin, userId: string, serieId: string, dataHora: string, incluirEste: boolean) {
  await admin.from('reminders').delete().eq('serie_id', serieId).eq('profile_id', userId)[incluirEste ? 'gte' : 'gt']('data_hora', dataHora)
  const { count } = await admin.from('reminders').select('id', { count: 'exact', head: true }).eq('serie_id', serieId).lt('data_hora', dataHora)
  if (!count) { await admin.from('reminder_series').delete().eq('id', serieId).eq('profile_id', userId); return }
  const ultimoDia = diaAnterior(diaNoFuso(new Date(dataHora)))
  await admin.from('reminder_series').update({ ate: ultimoDia }).eq('id', serieId).eq('profile_id', userId)
  await admin.from('reminders').update({ recorrencia_ate: ultimoDia }).eq('serie_id', serieId).lt('data_hora', dataHora)
}

/** `leadId`: reunião agendada a partir do CRM — linka o evento ao lead e avança a etapa dele */
export async function criarEventoAction(data: unknown, leadId?: string) {
  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }
  const parsed = eventoSchema.safeParse(data)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const d = parsed.data

  const admin = createAdminClient()
  const convidados = await resolverConvidados(admin, d.convidados, user.email)
  if (convidados.error) return { error: convidados.error }

  const { data: criado, error } = await admin
    .from('reminders')
    .insert({ profile_id: user.id, ...campos(d), data_hora: new Date(d.data_hora).toISOString(), crm_lead_id: leadId ?? null })
    .select('*')
    .single()
  if (error || !criado) return { error: error?.message ?? 'Não foi possível salvar o evento.' }
  if (leadId) await avancarLeadPorReuniao(admin, leadId)

  if (convidados.lista!.length) {
    const { error: errP } = await admin.from('reminder_participants').insert(convidados.lista!.map((c) => ({ reminder_id: criado.id, profile_id: c.id, email: c.email })))
    if (errP) return { error: `Evento salvo, mas os convidados não foram adicionados: ${errP.message}` }
  }

  // Repetição: este evento é a primeira ocorrência da série
  const regra = regraDe(d)
  let ocorrencias = 1
  if (regra.recorrencia) {
    const s = await iniciarSerie(admin, criado, regra, convidados.lista!)
    if (s.error) return { error: `Evento salvo, mas a repetição não foi criada: ${s.error}` }
    ocorrencias = s.ocorrencias ?? 1
  }

  const convites = await convidarPorEmail(admin, user.id, convidados.lista!.map((c) => c.email), criado.id, { ...normalizarEvento(criado), ...regra })
  revalidatePath('/dashboard')
  return { success: true, ocorrencias, convites }
}

/** Linhas afetadas por editar/excluir: o próprio evento ou ele e os próximos da mesma série */
async function eventosAlvo(admin: Admin, userId: string, id: string, escopo: Escopo) {
  const { data: atual } = await admin.from('reminders').select('*').eq('id', id).eq('profile_id', userId).maybeSingle()
  if (!atual) return null
  if (escopo === 'proximos' && atual.serie_id) {
    const { data } = await admin
      .from('reminders')
      .select('id, data_hora')
      .eq('serie_id', atual.serie_id)
      .eq('profile_id', userId)
      .gte('data_hora', atual.data_hora)
    return { atual, alvo: data ?? [] }
  }
  return { atual, alvo: [{ id: atual.id as string, data_hora: atual.data_hora as string }] }
}

/**
 * Edita o evento. Se a repetição mudou, vale a partir deste evento (como no Google Agenda):
 * a série antiga termina antes dele e uma nova começa nele com a regra nova.
 * Sem mudar a repetição: "este" altera só ele; "proximos" altera ele e os seguintes da série.
 */
export async function atualizarEventoAction(id: string, data: unknown, escopo: Escopo = 'este') {
  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }
  const parsed = eventoSchema.safeParse(data)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const d = parsed.data

  const admin = createAdminClient()
  const { data: atual } = await admin.from('reminders').select('*').eq('id', id).eq('profile_id', user.id).maybeSingle()
  if (!atual) return { error: 'Evento não encontrado.' }
  const convidados = await resolverConvidados(admin, d.convidados, user.email)
  if (convidados.error) return { error: convidados.error }

  const regraNova = regraDe(d)
  const regraAtual = regraDoEvento(atual)
  const mudouRegra = !mesmaRegra(regraNova, regraAtual)
  const novaDataHora = new Date(d.data_hora).toISOString()
  // Mudou data/aviso: o e-mail e o aviso no sino voltam a valer no novo horário
  const comuns = { ...campos(d), email_enviado_em: null, aviso_visto_em: null }

  const { data: existentes } = await admin.from('reminder_participants').select('reminder_id, profile_id').eq('reminder_id', id)
  const jaNoEvento = new Set((existentes ?? []).map((p) => p.profile_id))

  let ids = [id]
  let ocorrencias = 0
  if (mudouRegra) {
    // A série antiga termina antes deste evento; ele passa a ser avulso ou a primeira ocorrência da nova série
    if (atual.serie_id) await encerrarSerieAntes(admin, user.id, atual.serie_id, atual.data_hora, false)
    const { error } = await admin.from('reminders')
      .update({ ...comuns, data_hora: novaDataHora, serie_id: null, recorrencia: null, intervalo: 1, dias_semana: null, recorrencia_ate: null, ocorrencias: null })
      .eq('id', id).eq('profile_id', user.id)
    if (error) return { error: error.message }
    await sincronizarConvidados(admin, [id], convidados.lista!)
    if (regraNova.recorrencia) {
      const s = await iniciarSerie(admin, { ...atual, ...comuns, data_hora: novaDataHora }, regraNova, convidados.lista!)
      if (s.error) return { error: `Evento salvo, mas a nova repetição não foi criada: ${s.error}` }
      ocorrencias = s.ocorrencias ?? 0
    }
  } else {
    const alvos = await eventosAlvo(admin, user.id, id, escopo)
    if (!alvos) return { error: 'Evento não encontrado.' }
    ids = alvos.alvo.map((a) => a.id)
    // Nova data/hora deste evento; nos próximos da série, o mesmo deslocamento
    const delta = new Date(novaDataHora).getTime() - new Date(atual.data_hora).getTime()
    if (delta === 0) {
      const { error } = await admin.from('reminders').update(comuns).in('id', ids).eq('profile_id', user.id)
      if (error) return { error: error.message }
    } else {
      const resultados = await Promise.all(alvos.alvo.map((a) =>
        admin.from('reminders')
          .update({ ...comuns, data_hora: new Date(new Date(a.data_hora).getTime() + delta).toISOString() })
          .eq('id', a.id)
          .eq('profile_id', user.id),
      ))
      const falha = resultados.find((r) => r.error)
      if (falha?.error) return { error: falha.error.message }
      // Os próximos da série (criados depois) seguem o novo horário
      if (escopo === 'proximos' && atual.serie_id) {
        const { data: serie } = await admin.from('reminder_series').select('inicio').eq('id', atual.serie_id).maybeSingle()
        if (serie) await admin.from('reminder_series').update({ inicio: new Date(new Date(serie.inicio).getTime() + delta).toISOString() }).eq('id', atual.serie_id)
      }
      // Horário mudou: os convidados voltam a receber o aviso no sino
      await admin.from('reminder_participants').update({ lembrete_visto_em: null }).in('reminder_id', ids)
    }
    await sincronizarConvidados(admin, ids, convidados.lista!)
  }

  // Só os convidados novos recebem o convite por e-mail
  const novos = convidados.lista!.filter((c) => !jaNoEvento.has(c.id)).map((c) => c.email)
  const { data: salvo } = await admin.from('reminders').select(EVENTO_COLS).eq('id', id).single()
  const convites = salvo ? await convidarPorEmail(admin, user.id, novos, id, normalizarEvento(salvo)) : { enviados: 0, falhas: 0 }

  revalidatePath('/dashboard')
  return { success: true, atualizados: ids.length, ocorrencias, mudouRegra, convites }
}

/** Convidados das ocorrências: remove quem saiu e adiciona quem entrou */
async function sincronizarConvidados(admin: Admin, ids: string[], lista: { id: string; email: string }[]) {
  const { data: existentes } = await admin.from('reminder_participants').select('profile_id').in('reminder_id', ids)
  const desejados = new Map(lista.map((c) => [c.id, c.email]))
  const removidos = [...new Set((existentes ?? []).map((p) => p.profile_id).filter((pid) => !desejados.has(pid)))]
  if (removidos.length) await admin.from('reminder_participants').delete().in('reminder_id', ids).in('profile_id', removidos)
  if (desejados.size) {
    await admin.from('reminder_participants').upsert(
      ids.flatMap((rid) => [...desejados].map(([pid, email]) => ({ reminder_id: rid, profile_id: pid, email }))),
      { onConflict: 'reminder_id,profile_id', ignoreDuplicates: true },
    )
  }
}

export async function concluirEventoAction(id: string, concluido: boolean) {
  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }
  const admin = createAdminClient()
  const { error } = await admin
    .from('reminders')
    .update({ concluido, concluido_em: concluido ? new Date().toISOString() : null })
    .eq('id', id)
    .eq('profile_id', user.id)
  if (error) return { error: error.message }
  revalidatePath('/dashboard')
  return { success: true }
}

export async function excluirEventoAction(id: string, escopo: Escopo = 'este') {
  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }
  const admin = createAdminClient()
  const alvos = await eventosAlvo(admin, user.id, id, escopo)
  if (!alvos) return { error: 'Evento não encontrado.' }
  // Este e os próximos: a série também para de criar ocorrências
  if (escopo === 'proximos' && alvos.atual.serie_id) {
    await encerrarSerieAntes(admin, user.id, alvos.atual.serie_id, alvos.atual.data_hora, true)
    revalidatePath('/dashboard')
    return { success: true, excluidos: alvos.alvo.length }
  }
  const { error } = await admin.from('reminders').delete().in('id', alvos.alvo.map((a) => a.id)).eq('profile_id', user.id)
  if (error) return { error: error.message }
  if (alvos.atual.crm_lead_id) await reverterLeadSemReuniao(admin, alvos.atual.crm_lead_id)
  revalidatePath('/dashboard')
  return { success: true, excluidos: alvos.alvo.length }
}

/** Convidado aceita ou recusa: vale para este evento e, se for repetido, para os próximos da série */
export async function responderConviteAction(id: string, status: Exclude<StatusConvite, 'pendente'>) {
  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }
  const admin = createAdminClient()
  const { data: ev } = await admin.from('reminders').select('id, data_hora, serie_id').eq('id', id).maybeSingle()
  if (!ev) return { error: 'Evento não encontrado.' }

  let ids = [ev.id]
  if (ev.serie_id) {
    const { data } = await admin.from('reminders').select('id').eq('serie_id', ev.serie_id).gte('data_hora', ev.data_hora)
    ids = (data ?? []).map((r) => r.id)
  }
  const { data: atualizados, error } = await admin
    .from('reminder_participants')
    .update({ status, respondido_em: new Date().toISOString(), aviso_visto_em: new Date().toISOString() })
    .in('reminder_id', ids)
    .eq('profile_id', user.id)
    .select('id')
  if (error) return { error: error.message }
  if (!atualizados?.length) return { error: 'Você não foi convidado para este evento.' }
  revalidatePath('/dashboard')
  return { success: true }
}

/** Procura um usuário pelo e-mail (convidar para um evento ou compartilhar a agenda) */
export async function buscarPessoaAction(email: string): Promise<{ pessoa?: Pessoa; error?: string }> {
  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }
  const e = email.trim().toLowerCase()
  if (!EMAIL_RE.test(e)) return { error: 'Informe um e-mail válido.' }
  if (e === user.email?.toLowerCase()) return { error: 'Este é o seu próprio e-mail.' }

  const admin = createAdminClient()
  const id = await findUserIdByEmail(admin, e)
  if (!id) return { error: 'Não encontramos um usuário da Casa Empresarial com este e-mail.' }
  const { data: p } = await admin.from('profiles').select('name, avatar_url').eq('id', id).maybeSingle()
  return { pessoa: { id, email: e, nome: p?.name || e, avatar_url: p?.avatar_url ?? null } }
}

/**
 * Sugestões para convidar: membros ativos das empresas das quais participo (nome, e-mail e foto).
 * Usuários de outras empresas não aparecem aqui; podem ser convidados digitando o e-mail completo.
 */
export async function listarContatosAction(): Promise<Pessoa[]> {
  const user = await getAuthUser()
  if (!user) return []
  const admin = createAdminClient()

  const { data: minhas } = await admin.from('company_members').select('company_id').eq('profile_id', user.id).eq('status', 'active')
  const empresas = (minhas ?? []).map((m) => m.company_id)
  if (!empresas.length) return []

  const { data: membros } = await admin
    .from('company_members')
    .select('profile_id')
    .in('company_id', empresas)
    .eq('status', 'active')
    .neq('profile_id', user.id)
    .limit(300)
  const ids = [...new Set((membros ?? []).map((m) => m.profile_id as string))]
  if (!ids.length) return []

  // O e-mail fica no cadastro de acesso (auth), não em profiles
  const [{ data: perfis }, contas] = await Promise.all([
    admin.from('profiles').select('id, name, avatar_url').in('id', ids),
    Promise.all(ids.map((id) => admin.auth.admin.getUserById(id).then((r) => [id, r.data.user?.email ?? null] as const))),
  ])
  const emailPorId = new Map(contas)
  return (perfis ?? [])
    .filter((p) => emailPorId.get(p.id))
    .map((p) => ({ id: p.id, nome: p.name || emailPorId.get(p.id)!, email: emailPorId.get(p.id)!.toLowerCase(), avatar_url: p.avatar_url ?? null }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

/** Compartilha a minha agenda: a pessoa passa a ver meus eventos (só visualização) */
export async function compartilharAgendaAction(email: string) {
  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }
  const busca = await buscarPessoaAction(email)
  if (!busca.pessoa) return { error: busca.error }

  const admin = createAdminClient()
  const { error } = await admin.from('calendar_shares').insert({ owner_id: user.id, shared_with: busca.pessoa.id, shared_with_email: busca.pessoa.email })
  if (error) return { error: error.code === '23505' ? 'Sua agenda já está compartilhada com esta pessoa.' : error.message }

  const envio = await enviarAgendaCompartilhada({ para: busca.pessoa.email, donoNome: await nomeDe(admin, user.id), link: `${await getAppUrl()}/dashboard` })
  revalidatePath('/dashboard')
  return { success: true, pessoa: busca.pessoa, emailEnviado: envio.status === 'enviado' }
}

/** Dono para de compartilhar a agenda com alguém */
export async function removerAgendaCompartilhadaAction(profileId: string) {
  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }
  const admin = createAdminClient()
  const { error } = await admin.from('calendar_shares').delete().eq('owner_id', user.id).eq('shared_with', profileId)
  if (error) return { error: error.message }
  revalidatePath('/dashboard')
  return { success: true }
}

/** Quem recebeu deixa de acompanhar a agenda de alguém */
export async function deixarDeAcompanharAction(ownerId: string) {
  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }
  const admin = createAdminClient()
  const { error } = await admin.from('calendar_shares').delete().eq('owner_id', ownerId).eq('shared_with', user.id)
  if (error) return { error: error.message }
  revalidatePath('/dashboard')
  return { success: true }
}

/**
 * Para o sino da barra: avisos de eventos que já chegaram (notificação ligada e hora do aviso alcançada),
 * convites, agendas e senhas compartilhadas, contador de não vistos e quando será o próximo aviso (para avisar no minuto exato).
 * Também envia, com o sistema aberto, os e-mails de aviso devidos deste usuário.
 */
export async function resumoNotificacoesAction(): Promise<ResumoNotificacoes> {
  const user = await getAuthUser()
  if (!user) return RESUMO_VAZIO
  const admin = createAdminClient()

  // E-mails de aviso deste usuário (a rotina agendada cobre quem está com o sistema fechado)
  if (user.email) await enviarAvisosEventos(admin, { profileId: user.id, email: user.email })

  const companyId = (await cookies()).get('active_company_id')?.value
  const [{ data, error }, compartilhamentos, calendario, proximoConvite, sistema] = await Promise.all([
    admin
      .from('reminders')
      .select(EVENTO_COLS)
      .eq('profile_id', user.id)
      .eq('concluido', false)
      .eq('notificar', true)
      .order('data_hora', { ascending: true })
      .limit(100),
    getAvisosCompartilhamento(user.id, 20),
    getAvisosCalendario(user.id, 30),
    getProximoAvisoConvite(user.id),
    getAvisosSistema(admin, user.id, companyId, 30),
  ])
  const outrosNaoVistos = compartilhamentos.filter((c) => !c.aviso_visto_em).length + calendario.filter((c) => !c.visto).length + sistema.filter((s) => !s.visto).length
  if (error || !data) return { ...RESUMO_VAZIO, compartilhamentos, calendario, sistema, naoVistos: outrosNaoVistos }

  const agora = Date.now()
  const lista = (data as Parameters<typeof normalizarEvento>[0][]).map((r) => ({ ...normalizarEvento(r), origem: 'meu' as const, participantes: [] }))
  const avisos = lista.filter((e) => horaAviso(e) <= agora)
  const futuros = [...lista.filter((e) => horaAviso(e) > agora).map(horaAviso), ...(proximoConvite ? [proximoConvite] : [])]
  const proximoAvisoEm = futuros.length ? new Date(Math.min(...futuros)).toISOString() : null
  // Contador do sino: só os avisos ainda não vistos
  const naoVistos = avisos.filter((e) => !e.aviso_visto_em).length + outrosNaoVistos
  return { avisos, compartilhamentos, calendario, sistema, naoVistos, proximoAvisoEm }
}

/** Abriu o sino ou a página de notificações: os avisos que já chegaram passam a "vistos" (zera o contador) */
export async function marcarAvisosVistosAction() {
  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }
  const admin = createAdminClient()
  const agoraIso = new Date().toISOString()
  // Compartilhamentos, convites e agendas recebidos (ignora erro se as colunas ainda não existirem no banco)
  await Promise.all([
    admin.from('credential_shares').update({ aviso_visto_em: agoraIso }).eq('shared_with', user.id).is('aviso_visto_em', null),
    admin.from('reminder_participants').update({ aviso_visto_em: agoraIso }).eq('profile_id', user.id).is('aviso_visto_em', null),
    admin.from('calendar_shares').update({ aviso_visto_em: agoraIso }).eq('shared_with', user.id).is('aviso_visto_em', null),
    marcarAvisosSistemaVistos(admin, user.id),
  ])

  // Avisos de horário dos eventos para os quais fui convidado
  const { data: convites } = await admin
    .from('reminder_participants')
    .select('id, reminders(data_hora, antecedencia_min, notificar)')
    .eq('profile_id', user.id)
    .is('lembrete_visto_em', null)
    .limit(500)
  type Conv = { id: string; reminders: { data_hora: string; antecedencia_min: number; notificar: boolean } | null }
  const convitesChegados = ((convites ?? []) as unknown as Conv[]).filter((c) => c.reminders?.notificar && horaAviso(c.reminders) <= Date.now()).map((c) => c.id)
  if (convitesChegados.length) await admin.from('reminder_participants').update({ lembrete_visto_em: agoraIso }).in('id', convitesChegados)

  const { data } = await admin
    .from('reminders')
    .select('id, data_hora, antecedencia_min')
    .eq('profile_id', user.id)
    .eq('notificar', true)
    .is('aviso_visto_em', null)
    .lte('data_hora', new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString())
  const ids = (data ?? []).filter((e) => horaAviso(e) <= Date.now()).map((e) => e.id)
  if (!ids.length) return { success: true }
  const { error } = await admin.from('reminders').update({ aviso_visto_em: agoraIso }).in('id', ids)
  if (error) return { error: error.message }
  return { success: true }
}
