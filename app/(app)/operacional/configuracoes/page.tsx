import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getEtapasOrdensServico } from '../ordens-de-servico/queries'
import { ConfigEtapasOS } from './components/config-etapas-os'

export const dynamic = 'force-dynamic'

export default async function ConfiguracoesOperacionalPage() {
  await exigirAcessoPagina('operacional.configuracoes')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const etapas = await getEtapasOrdensServico(companyId)

  return (
    <div className="w-full">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Configurações</h1>
        <Breadcrumb />
      </div>

      <div className="flex flex-col gap-4">
        <ConfigEtapasOS companyId={companyId} inicial={etapas} />
      </div>
    </div>
  )
}
