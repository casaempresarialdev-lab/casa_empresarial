import { createAdminClient } from '@/lib/supabase/server'
import { pode, type Permissoes } from '@/lib/acesso/catalogo'
import type { IconName } from '@/components/ui/icon'

type Admin = ReturnType<typeof createAdminClient>

export type Atalho = { label: string; href: string; icon: IconName }

/**
 * Os atalhos do colaborador são de quem ocupa um cargo da Estrutura: pela ficha da Equipe ou, sem ficha, pelo cargo do usuário
 * ('*': position_id vem das migrations 20261108000090/91)
 */
export async function cargoDoUsuario(admin: Admin, companyId: string, profileId: string) {
  const [{ data: fichas }, { data: membro }] = await Promise.all([
    admin.from('employees').select('*').eq('company_id', companyId).eq('profile_id', profileId).not('status', 'in', '(inativo,demitido)'),
    admin.from('company_members').select('*').eq('company_id', companyId).eq('profile_id', profileId).eq('status', 'active').maybeSingle(),
  ])
  const ids = [
    ...((fichas ?? []) as { position_id?: string | null }[]).map((f) => f.position_id),
    (membro as { position_id?: string | null } | null)?.position_id,
  ].filter((id): id is string => !!id)
  if (!ids.length) return { temCargo: false, batePonto: false }
  // '*': bate_ponto vem da migration 20261110000105; sem ela, todo cargo registra ponto
  const { data: cargos } = await admin.from('job_positions').select('*').in('id', ids)
  return { temCargo: true, batePonto: ((cargos ?? []) as { bate_ponto?: boolean | null }[]).some((c) => c.bate_ponto !== false) }
}

/**
 * Atalhos do colaborador (Bater ponto, Meu ponto, Minhas férias, Meu holerite, Minha saúde),
 * com as mesmas regras dos lançadores da Visão geral: perfil libera, a pessoa tem cargo,
 * o cargo bate ponto (ponto) e a Folha publica holerites (holerite).
 */
export async function getAtalhos({ companyId, profileId, colaborador, permissoes }: {
  companyId: string
  profileId: string
  colaborador: boolean
  permissoes: Permissoes
}): Promise<Atalho[]> {
  if (!colaborador && !pode(permissoes, 'visao-geral.bater-ponto')) return []
  const admin = createAdminClient()
  const [cargo, { data: folha }] = await Promise.all([
    cargoDoUsuario(admin, companyId, profileId),
    admin.from('payroll_settings').select('holerite_ativo').eq('company_id', companyId).maybeSingle(),
  ])
  if (!cargo.temCargo) return []
  return [
    ...(cargo.batePonto
      ? [
          { label: 'Bater ponto', href: '/registrar-ponto', icon: 'alarm' as const },
          { label: 'Meu ponto', href: '/meu-ponto', icon: 'calendar' as const },
        ]
      : []),
    { label: 'Minhas férias', href: '/minhas-ferias', icon: 'star' },
    ...(folha?.holerite_ativo ? [{ label: 'Meu holerite', href: '/meu-holerite', icon: 'file' as const }] : []),
    { label: 'Minha saúde', href: '/minha-saude', icon: 'shield' },
  ]
}
