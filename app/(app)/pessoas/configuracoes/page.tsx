import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { PageTitle } from '@/components/layout/page-title'
import { getViewerContext } from '@/lib/auth/viewer'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getClinicas, getConfigAdmissao } from '../admissao/queries'
import { getConfigRescisao } from '../rescisao/queries'
import { getConfigFolha } from '../folha-de-pagamento/queries'
import { adicionalEfetivo, type AdicionalCargo } from '@/lib/folha/config'
import { ConfigAbas } from '../../configuracoes/components/config-abas'
import { ConfigAdmissao } from '../../configuracoes/components/config-admissao'
import { ConfigRescisao } from '../../configuracoes/components/config-rescisao'
import { ConfigFolhaForm } from '../../configuracoes/components/config-folha'
import { ConfigFeriasForm } from '../../configuracoes/components/config-ferias'

export const dynamic = 'force-dynamic'

// Pessoas → Configurações: regras de admissão, rescisão, folha de pagamento e férias
export default async function ConfiguracoesPessoasPage() {
  await exigirAcessoPagina('pessoas.configuracoes')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const viewer = await getViewerContext(companyId)
  if (viewer?.isColaborador) redirect('/dashboard')

  const admin = createAdminClient()
  const [configAdmissao, configRescisao, configFolha, clinicas, { data: posicoes }, { data: pessoas }] = await Promise.all([
    getConfigAdmissao(companyId),
    getConfigRescisao(companyId),
    getConfigFolha(companyId),
    getClinicas(companyId),
    // Resumo dos adicionais de risco: definidos no cargo (Organograma) e nas exceções da ficha ('*': colunas das migrations 102 e 103)
    admin.from('job_positions').select('*').eq('company_id', companyId),
    admin.from('employees').select('*').eq('company_id', companyId).not('status', 'in', '(inativo,demitido)'),
  ])
  const adicionais = {
    // Só os adicionais que contam hoje (insalubridade desligada não entra)
    cargos: ((posicoes ?? []) as { adicional?: string | null }[]).filter((p) => p.adicional && adicionalEfetivo(p.adicional as AdicionalCargo) !== 'nenhum').length,
    excecoes: ((pessoas ?? []) as { adicional_risco?: string | null }[]).filter((p) => p.adicional_risco && adicionalEfetivo(p.adicional_risco as AdicionalCargo) !== 'nenhum').length,
  }

  return (
    <div className="w-full">
      <PageTitle title="Configurações" />
      <ConfigAbas
        admissao={<ConfigAdmissao companyId={companyId} inicial={configAdmissao} clinicas={clinicas} />}
        rescisao={<ConfigRescisao companyId={companyId} inicial={configRescisao} clinicas={clinicas.length} />}
        folha={<ConfigFolhaForm companyId={companyId} inicial={configFolha} adicionais={adicionais} />}
        ferias={<ConfigFeriasForm companyId={companyId} inicial={configFolha} />}
      />
    </div>
  )
}
