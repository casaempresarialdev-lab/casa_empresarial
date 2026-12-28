import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getQuemFez } from '../gestao-clientes/queries'
import { getPlanos } from './queries'
import { PlanejamentoClient } from './components/planejamento-client'

export const dynamic = 'force-dynamic'

// Planejamento Estratégico (protótipo do Rodrigo, item 4 do PDF). ?novo=1 já abre o formulário.
export default async function PlanejamentoPage({ searchParams }: { searchParams: Promise<{ novo?: string }> }) {
  await exigirAcessoPagina('marketing.planejamento')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const [planos, responsaveis, params] = await Promise.all([getPlanos(companyId), getQuemFez(companyId, user.id), searchParams])

  return (
    <div className="w-full">
      <PlanejamentoClient planos={planos} companyId={companyId} responsaveis={responsaveis} novo={params.novo === '1'} />
    </div>
  )
}
