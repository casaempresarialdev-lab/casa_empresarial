'use server'

import { revalidatePath } from 'next/cache'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { semAcesso } from '@/lib/auth/acesso'
import { BASES_REGRA_FUNCIONARIO, BASES_REGRA_PADRAO } from './types'

async function getAuthUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

function parseMoney(v: string | null): number {
  if (!v) return 0
  return parseFloat(v.replace(/\./g, '').replace(',', '.')) || 0
}

/** employeeId null = regra padrão da empresa */
export async function salvarRegraComissaoAction(companyId: string, employeeId: string | null, formData: FormData) {
  const negado = await semAcesso('operacional.comissoes', companyId)
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const tipo = formData.get('tipo') as 'percentual' | 'valor_fixo_dia'
  const base = (formData.get('base') as string) || null
  const percentualRaw = formData.get('percentual') as string
  const valorFixoRaw = formData.get('valor_fixo') as string

  if (employeeId === null && tipo !== 'percentual') {
    return { error: 'A regra padrão da empresa só aceita percentual sobre uma base.' }
  }

  const basesPermitidas = employeeId === null ? BASES_REGRA_PADRAO : BASES_REGRA_FUNCIONARIO

  let payload: { tipo: string; base: string | null; percentual: number | null; valor_fixo: number | null }
  if (tipo === 'percentual') {
    if (!base || !basesPermitidas.includes(base as typeof basesPermitidas[number])) return { error: 'Selecione uma base válida.' }
    const percentual = parseMoney(percentualRaw)
    if (!percentual || percentual <= 0 || percentual > 100) return { error: 'Informe um percentual entre 0 e 100.' }
    payload = { tipo: 'percentual', base, percentual, valor_fixo: null }
  } else {
    const valorFixo = parseMoney(valorFixoRaw)
    if (!valorFixo || valorFixo <= 0) return { error: 'Informe um valor por dia maior que zero.' }
    payload = { tipo: 'valor_fixo_dia', base: null, percentual: null, valor_fixo: valorFixo }
  }

  const admin = createAdminClient()
  // Partial unique index (regra padrão x por funcionário) não combina bem com upsert via onConflict —
  // busca a existente e decide entre update/insert.
  let existente = admin.from('commission_rules').select('id').eq('company_id', companyId)
  existente = employeeId === null ? existente.is('employee_id', null) : existente.eq('employee_id', employeeId)
  const { data: atual } = await existente.maybeSingle()

  const { error } = atual
    ? await admin.from('commission_rules').update(payload).eq('id', atual.id)
    : await admin.from('commission_rules').insert({ company_id: companyId, employee_id: employeeId, ativo: true, ...payload })
  if (error) return { error: error.message }

  revalidatePath('/operacional/comissoes')
  return { success: true }
}

export async function excluirRegraFuncionarioAction(companyId: string, employeeId: string) {
  const negado = await semAcesso('operacional.comissoes', companyId)
  if (negado) return negado

  const user = await getAuthUser()
  if (!user) return { error: 'Não autenticado' }

  const admin = createAdminClient()
  const { error } = await admin.from('commission_rules').delete().eq('company_id', companyId).eq('employee_id', employeeId)
  if (error) return { error: error.message }

  revalidatePath('/operacional/comissoes')
  return { success: true }
}
