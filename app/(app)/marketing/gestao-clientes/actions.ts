'use server'

import { revalidatePath } from 'next/cache'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { semAcesso } from '@/lib/auth/acesso'
import { ehTipoContatoPv } from '@/lib/marketing/gestao-clientes'

// Gestão de clientes — pós-venda: contatos realizados, datas promocionais e lembretes feitos.

type Resultado = { error: string } | { success: true }

const MIGRATION = 'Execute a migration 20261227000136_gestao_clientes.sql no Supabase e tente de novo.'

function erroBanco(error: { code?: string; message: string }): { error: string } {
  if (['42P01', 'PGRST200', 'PGRST205', 'PGRST204', '42703'].includes(error.code ?? '')) return { error: MIGRATION }
  return { error: error.message }
}

async function liberado(companyId: string): Promise<{ error: string } | { userId: string }> {
  const negado = await semAcesso('marketing.gestao-clientes', companyId)
  if (negado) return negado
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }
  return { userId: user.id }
}

const txt = (fd: FormData, k: string) => ((fd.get(k) as string | null) ?? '').trim()
const dataValida = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s))
const revalidar = () => revalidatePath('/marketing/gestao-clientes')

export async function registrarContatoAction(companyId: string, fd: FormData): Promise<Resultado> {
  const ok = await liberado(companyId)
  if ('error' in ok) return ok

  const contactId = txt(fd, 'contact_id')
  const tipo = txt(fd, 'tipo')
  const data = txt(fd, 'data')
  const feitoPor = txt(fd, 'feito_por')
  const observacao = txt(fd, 'observacao').slice(0, 300) || null
  const chave = txt(fd, 'lembrete_chave') || null

  const faltam = [!contactId && 'Cliente', !tipo && 'Tipo de contato', !data && 'Data', !feitoPor && 'Feito por'].filter(Boolean)
  if (faltam.length) return { error: `Preencha: ${faltam.join(', ')}.` }
  if (!ehTipoContatoPv(tipo)) return { error: 'Tipo de contato inválido.' }
  if (!dataValida(data)) return { error: 'Data inválida.' }

  const admin = createAdminClient()
  const { data: cliente } = await admin.from('contacts').select('nome').eq('id', contactId).eq('company_id', companyId).maybeSingle()
  if (!cliente) return { error: 'Cliente não encontrado.' }

  const { error } = await admin.from('posvenda_contatos').insert({
    company_id: companyId, contact_id: contactId, cliente_nome: cliente.nome, tipo, data,
    feito_por: feitoPor.slice(0, 120), observacao, lembrete_chave: chave, created_by: ok.userId,
  })
  if (error) return erroBanco(error)

  // Registrado pelo ⋮ do lembrete: o lembrete fica como feito
  if (chave) {
    const { error: e2 } = await admin.from('lembretes_feitos').upsert({ company_id: companyId, chave }, { onConflict: 'company_id,chave', ignoreDuplicates: true })
    if (e2) return erroBanco(e2)
  }
  revalidar()
  return { success: true }
}

export async function excluirContatoAction(companyId: string, id: string): Promise<Resultado> {
  const ok = await liberado(companyId)
  if ('error' in ok) return ok
  const { error } = await createAdminClient().from('posvenda_contatos').delete().eq('id', id).eq('company_id', companyId)
  if (error) return erroBanco(error)
  revalidar()
  return { success: true }
}

/** Marcar como feito / Reabrir */
export async function alternarLembreteAction(companyId: string, chave: string, feito: boolean): Promise<Resultado> {
  const ok = await liberado(companyId)
  if ('error' in ok) return ok
  if (!/^(pc|an|pr):/.test(chave) || chave.length > 200) return { error: 'Lembrete inválido.' }
  const admin = createAdminClient()
  const { error } = feito
    ? await admin.from('lembretes_feitos').upsert({ company_id: companyId, chave }, { onConflict: 'company_id,chave', ignoreDuplicates: true })
    : await admin.from('lembretes_feitos').delete().eq('company_id', companyId).eq('chave', chave)
  if (error) return erroBanco(error)
  revalidar()
  return { success: true }
}

export async function salvarDataPromocionalAction(companyId: string, fd: FormData): Promise<Resultado> {
  const ok = await liberado(companyId)
  if ('error' in ok) return ok
  const nome = txt(fd, 'nome').slice(0, 60)
  const data = txt(fd, 'data')
  const faltam = [!nome && 'Nome', !data && 'Data'].filter(Boolean)
  if (faltam.length) return { error: `Preencha: ${faltam.join(', ')}.` }
  if (!dataValida(data)) return { error: 'Data inválida.' }
  const { error } = await createAdminClient().from('datas_promocionais').insert({ company_id: companyId, nome, data })
  if (error) return erroBanco(error)
  revalidar()
  return { success: true }
}

export async function excluirDataPromocionalAction(companyId: string, id: string): Promise<Resultado> {
  const ok = await liberado(companyId)
  if ('error' in ok) return ok
  const admin = createAdminClient()
  const { error } = await admin.from('datas_promocionais').delete().eq('id', id).eq('company_id', companyId)
  if (error) return erroBanco(error)
  await admin.from('lembretes_feitos').delete().eq('company_id', companyId).like('chave', `pr:${id}:%`)
  revalidar()
  return { success: true }
}
