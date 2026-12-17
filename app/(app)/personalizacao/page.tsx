import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { DEFAULT_BRAND_COLOR } from '@/lib/theme'
import { PageTitle } from '@/components/layout/page-title'
import { getCompany } from '../empresa/queries'
import { ConfigIdentidadeVisual } from '../configuracoes/components/config-identidade-visual'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getPaginasPorGrupo } from '../paginas/queries'
import { PersonalizacaoAbas } from './components/personalizacao-abas'
import { PaginasCriadas } from './components/paginas-criadas'
import { GRUPOS_MENU } from '@/lib/menu-customizado/types'

export const dynamic = 'force-dynamic'

// Personalização (menu do usuário): logos, ícone e cores da empresa.
// As configurações de RH (admissão, rescisão, folha, férias) ficam em Pessoas → Configurações.
export default async function PersonalizacaoPage() {
  await exigirAcessoPagina('sistema.configuracoes')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const [company, { data: row }, paginasPorGrupo] = await Promise.all([
    getCompany(companyId),
    // select('*'): as colunas opcionais (migrations 20261023000053/54) podem ainda não existir
    createAdminClient().from('companies').select('*').eq('id', companyId).maybeSingle(),
    getPaginasPorGrupo(companyId),
  ])
  const extras = (row ?? {}) as Record<string, string | null | undefined>
  const paginas = GRUPOS_MENU.flatMap((g) => paginasPorGrupo[g.key].map((p) => ({ ...p, grupo: g.key })))

  return (
    <div className="w-full">
      <PageTitle title="Personalização" />
      <PersonalizacaoAbas
        identidadeVisual={
          <ConfigIdentidadeVisual
            companyId={companyId}
            logoUrl={company?.logo_url ?? null}
            logoReduzidaUrl={extras.logo_reduzida_url ?? null}
            logoReduzidaDisponivel={'logo_reduzida_url' in extras}
            iconeUrl={extras.icone_url ?? null}
            iconeDisponivel={'icone_url' in extras}
            corFundo={extras.cor_fundo ?? null}
            corFundoDisponivel={'cor_fundo' in extras}
            corPrimaria={company?.cor_primaria ?? DEFAULT_BRAND_COLOR}
          />
        }
        paginasCriadas={<PaginasCriadas paginas={paginas} companyId={companyId} />}
      />
    </div>
  )
}
