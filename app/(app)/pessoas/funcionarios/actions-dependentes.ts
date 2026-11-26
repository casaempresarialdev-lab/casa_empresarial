'use server'

import { createClient, createAdminClient } from '@/lib/supabase/server'
import { semAcesso } from '@/lib/auth/acesso'
import { getDependentes, type DependenteGravado } from '@/lib/dependentes-salvar'
import type { DocDependenteKey } from '@/lib/dependentes'

const BUCKET = 'documentos'

/** Mesmas regras dos documentos do funcionário: membro da empresa; o colaborador, só os próprios */
async function podeVer(employeeId: string) {
  const negado = await semAcesso(['pessoas.funcionarios', 'pessoas.admissao', 'pessoas.rescisao'])
  if (negado) return { error: negado.error }
  const { data: { user } } = await (await createClient()).auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const admin = createAdminClient()
  const { data: emp } = await admin.from('employees').select('company_id, profile_id').eq('id', employeeId).maybeSingle()
  if (!emp) return { error: 'Funcionário não encontrado.' }
  const { data: membro } = await admin
    .from('company_members').select('role')
    .eq('company_id', emp.company_id).eq('profile_id', user.id).eq('status', 'active').maybeSingle()
  if (!membro || (membro.role === 'colaborador' && emp.profile_id !== user.id)) return { error: 'Sem permissão.' }
  return { admin }
}

/** Dependentes do funcionário, para a ficha */
export async function listarDependentesAction(employeeId: string): Promise<{ dependentes?: DependenteGravado[]; error?: string }> {
  const r = await podeVer(employeeId)
  if ('error' in r) return { error: r.error }
  return { dependentes: await getDependentes(r.admin, employeeId) }
}

/** Link temporário de um documento de dependente */
export async function getDependenteDocUrlAction(employeeId: string, dependenteId: string, key: DocDependenteKey, downloadName?: string): Promise<{ url?: string; error?: string }> {
  const r = await podeVer(employeeId)
  if ('error' in r) return { error: r.error }
  const { data: dep } = await r.admin.from('employee_dependents').select('documentos').eq('id', dependenteId).eq('employee_id', employeeId).maybeSingle()
  const path = (dep?.documentos as Record<string, { path: string }> | undefined)?.[key]?.path
  if (!path) return { error: 'Arquivo não encontrado.' }
  const { data, error } = await r.admin.storage.from(BUCKET).createSignedUrl(path, 3600, downloadName ? { download: downloadName } : undefined)
  if (error) return { error: error.message }
  return { url: data.signedUrl }
}
