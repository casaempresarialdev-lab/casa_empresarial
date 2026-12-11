import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getViewerContext } from '@/lib/auth/viewer'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { getEstrutura } from '../../empresa/estrutura/queries'
import { getCompany } from '../../empresa/queries'
import { EstruturaClient } from '../../empresa/estrutura/components/estrutura-client'

export const dynamic = 'force-dynamic'

// Organograma: departamentos e cargos da empresa, que alimentam Vagas, Admissão e a ficha da Equipe
export default async function OrganogramaPage() {
  await exigirAcessoPagina('pessoas.organograma')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  // Colaborador não altera a estrutura
  const viewer = await getViewerContext(companyId)
  if (viewer?.isColaborador) redirect('/dashboard')

  const [{ departamentos, cargos }, company] = await Promise.all([getEstrutura(companyId), getCompany(companyId)])

  return (
    <div className="w-full">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Organograma</h1>
        <Breadcrumb />
      </div>
      <EstruturaClient companyId={companyId} company={company} departamentos={departamentos} cargos={cargos} ativa />
    </div>
  )
}
