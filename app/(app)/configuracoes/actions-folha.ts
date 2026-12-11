'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/server'
import { semAcesso } from '@/lib/auth/acesso'
import { configFolhaSchema } from '@/lib/validations/folha'
import { CALCULO_SISTEMA_HABILITADO } from '@/lib/folha/config'
import { configFeriasSchema } from '@/lib/validations/ferias'

/** Só as regras de férias: as demais colunas da folha ficam como estão */
export async function salvarConfigFeriasAction(companyId: string, data: unknown) {
  const negado = await semAcesso('pessoas.configuracoes', companyId)
  if (negado) return negado

  const parsed = configFeriasSchema.safeParse(data)
  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const { error } = await createAdminClient().from('payroll_settings').upsert({ company_id: companyId, ...parsed.data, updated_at: new Date().toISOString() }, { onConflict: 'company_id' })
  if (error) return { error: error.message }

  revalidatePath('/pessoas/configuracoes')
  revalidatePath('/pessoas/ferias')
  revalidatePath('/minhas-ferias')
  return { success: true as const }
}

export async function salvarConfigFolhaAction(companyId: string, data: unknown) {
  const negado = await semAcesso('pessoas.configuracoes', companyId)
  if (negado) return negado

  const parsed = configFolhaSchema.safeParse(data)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const { modo_periodo, dia_corte, holerite_modo, beneficios_quando, beneficios_dia, responsavel_calculo, ...resto } = parsed.data

  const { error } = await createAdminClient().from('payroll_settings').upsert({
    company_id: companyId,
    ...resto,
    dia_corte: modo_periodo === 'corte' ? dia_corte : null,
    // Junto com o salário: sem dia próprio
    beneficios_dia: beneficios_quando === 'salario' ? null : beneficios_dia,
    beneficios_mes: beneficios_quando === 'salario' ? 'seguinte' : beneficios_quando,
    // Cálculo pelo sistema desligado: o bloco "Fechamento e holerite" está oculto e o que foi salvo antes fica como está
    ...(CALCULO_SISTEMA_HABILITADO ? {
      responsavel_calculo,
      holerite_ativo: holerite_modo !== 'nao',
      holerite_fonte: holerite_modo === 'arquivo' ? 'arquivo' : 'sistema',
    } : {}),
    updated_at: new Date().toISOString(),
  }, { onConflict: 'company_id' })
  if (error) {
    if (error.code === 'PGRST204') return { error: 'Execute as migrations da folha (a mais recente é a 20261211000124) para salvar as novas regras.' }
    if (error.code === '23514') return { error: 'Execute a migration 20261211000124 para salvar as novas datas de pagamento.' }
    return { error: error.message }
  }

  revalidatePath('/pessoas/configuracoes')
  revalidatePath('/pessoas/folha-de-pagamento')
  revalidatePath('/meu-holerite')
  return { success: true as const }
}
