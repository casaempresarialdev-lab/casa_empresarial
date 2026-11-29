'use server'

import { podeVerFuncionario } from '@/lib/funcionario-acesso'
import { getDependentes, type DependenteGravado } from '@/lib/dependentes-salvar'
import type { DocDependenteKey } from '@/lib/dependentes'

const BUCKET = 'documentos'

/** Dependentes do funcionário, para a ficha */
export async function listarDependentesAction(employeeId: string): Promise<{ dependentes?: DependenteGravado[]; error?: string }> {
  const r = await podeVerFuncionario(employeeId)
  if ('error' in r) return { error: r.error }
  return { dependentes: await getDependentes(r.admin, employeeId) }
}

/** Link temporário de um documento de dependente */
export async function getDependenteDocUrlAction(employeeId: string, dependenteId: string, key: DocDependenteKey, downloadName?: string): Promise<{ url?: string; error?: string }> {
  const r = await podeVerFuncionario(employeeId)
  if ('error' in r) return { error: r.error }
  const { data: dep } = await r.admin.from('employee_dependents').select('documentos').eq('id', dependenteId).eq('employee_id', employeeId).maybeSingle()
  const path = (dep?.documentos as Record<string, { path: string }> | undefined)?.[key]?.path
  if (!path) return { error: 'Arquivo não encontrado.' }
  const { data, error } = await r.admin.storage.from(BUCKET).createSignedUrl(path, 3600, downloadName ? { download: downloadName } : undefined)
  if (error) return { error: error.message }
  return { url: data.signedUrl }
}
