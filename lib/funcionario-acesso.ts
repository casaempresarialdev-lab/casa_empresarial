import { createClient, createAdminClient } from '@/lib/supabase/server'
import { semAcesso } from '@/lib/auth/acesso'

/**
 * Quem pode ver os dados de um funcionário fora da própria ficha (dependentes, férias, exames...):
 * membro ativo da empresa com acesso a Equipe, Admissão ou Rescisão; o colaborador, só os próprios.
 */
export async function podeVerFuncionario(employeeId: string): Promise<{ error: string } | { admin: ReturnType<typeof createAdminClient>; companyId: string }> {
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
  return { admin, companyId: emp.company_id as string }
}
