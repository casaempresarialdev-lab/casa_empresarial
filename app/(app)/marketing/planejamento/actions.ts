'use server'

import { revalidatePath } from 'next/cache'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { semAcesso } from '@/lib/auth/acesso'
import { PL_AREAS, PL_ENCERRAMENTOS, PL_FREQUENCIAS, PL_OBJETIVOS, PL_PRIORIDADES } from '@/lib/marketing/planejamento'

// Planejamento Estratégico: criar, editar e excluir planos. Permissão marketing.planejamento.

type Resultado = { error: string } | { success: true; id: string }

const MIGRATION = 'Execute a migration 20261227000137_planejamento_estrategico.sql no Supabase e tente de novo.'

function erroBanco(error: { code?: string; message: string }): { error: string } {
  if (['42P01', 'PGRST200', 'PGRST205', 'PGRST204', '42703', '23514'].includes(error.code ?? '')) return { error: MIGRATION }
  return { error: error.message }
}

async function liberado(companyId: string): Promise<{ error: string } | { userId: string }> {
  const negado = await semAcesso('marketing.planejamento', companyId)
  if (negado) return negado
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }
  return { userId: user.id }
}

const txt = (fd: FormData, k: string, max = 1000) => ((fd.get(k) as string | null) ?? '').trim().slice(0, max) || null
const escolha = <T extends string>(fd: FormData, k: string, ops: readonly T[]) => {
  const v = txt(fd, k)
  return v && (ops as readonly string[]).includes(v) ? v : null
}
const data = (fd: FormData, k: string) => {
  const v = txt(fd, k)
  return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null
}
/** Aceita "1.200", "1200,5" e "1200.5" */
const numero = (fd: FormData, k: string): number | null | 'erro' => {
  let v = ((fd.get(k) as string | null) ?? '').trim()
  if (!v) return null
  if (v.includes(',')) v = v.replace(/\./g, '').replace(',', '.')
  const n = Number(v)
  return Number.isFinite(n) ? n : 'erro'
}

export async function salvarPlanoAction(companyId: string, id: string | null, fd: FormData): Promise<Resultado> {
  const ok = await liberado(companyId)
  if ('error' in ok) return ok

  const tema = txt(fd, 'tema', 150)
  if (!tema) return { error: 'Preencha: Tema.' }
  const valores = { valor_inicial: numero(fd, 'valor_inicial'), valor_atual: numero(fd, 'valor_atual'), valor_alvo: numero(fd, 'valor_alvo') }
  if (Object.values(valores).includes('erro')) return { error: 'Confira os valores: use só números.' }
  const inicio = data(fd, 'inicio')
  const prazo = data(fd, 'prazo')
  if (inicio && prazo && prazo < inicio) return { error: 'O prazo não pode ser antes do início.' }

  const campos = {
    area: escolha(fd, 'area', PL_AREAS),
    tema,
    motivo: txt(fd, 'motivo'),
    meta: txt(fd, 'meta'),
    indicador: txt(fd, 'indicador', 150),
    ...(valores as Record<keyof typeof valores, number | null>),
    plano_acao: txt(fd, 'plano_acao', 2000),
    responsavel: txt(fd, 'responsavel', 120),
    inicio,
    prazo,
    frequencia: escolha(fd, 'frequencia', PL_FREQUENCIAS),
    prioridade: escolha(fd, 'prioridade', PL_PRIORIDADES),
    encerramento: escolha(fd, 'encerramento', PL_ENCERRAMENTOS),
    objetivo: escolha(fd, 'objetivo', PL_OBJETIVOS),
    ir_para_alerta: txt(fd, 'ir_para_alerta') === 'Sim',
    observacoes: txt(fd, 'observacoes'),
  }

  const admin = createAdminClient()
  let planoId = id
  if (id) {
    const { error } = await admin.from('planos_estrategicos').update(campos).eq('id', id).eq('company_id', companyId)
    if (error) return erroBanco(error)
  } else {
    const { data: novo, error } = await admin.from('planos_estrategicos').insert({ ...campos, company_id: companyId, created_by: ok.userId }).select('id').single()
    if (error) return erroBanco(error)
    planoId = novo.id
  }
  revalidar()
  return { success: true, id: planoId! }
}

export async function excluirPlanoAction(companyId: string, id: string): Promise<Resultado> {
  const ok = await liberado(companyId)
  if ('error' in ok) return ok
  const { error } = await createAdminClient().from('planos_estrategicos').delete().eq('id', id).eq('company_id', companyId)
  if (error) return erroBanco(error)
  revalidar()
  return { success: true, id }
}

function revalidar() {
  revalidatePath('/marketing/planejamento', 'layout')
  revalidatePath('/marketing/gestao-clientes')
  revalidatePath('/dashboard')
}
