import { cookies } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getQuemFez } from '../../gestao-clientes/queries'
import { getPlanoById } from '../queries'
import { PlanoPage } from '../components/plano-page'

export const dynamic = 'force-dynamic'

// Página do plano ("Visualizar" no protótipo)
export default async function PlanoDetalhePage({ params }: { params: Promise<{ id: string }> }) {
  await exigirAcessoPagina('marketing.planejamento')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const { id } = await params
  const [plano, responsaveis] = await Promise.all([getPlanoById(id, companyId), getQuemFez(companyId, user.id)])
  if (!plano) notFound()

  return (
    <div className="w-full">
      <PlanoPage key={id} plano={plano} companyId={companyId} responsaveis={responsaveis} />
    </div>
  )
}
