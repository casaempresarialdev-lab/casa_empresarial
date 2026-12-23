import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { PageTitle } from '@/components/layout/page-title'
import { exigirAcessoPagina } from '@/lib/auth/acesso'

export const dynamic = 'force-dynamic'

export default async function ConfiguracoesMarketingPage() {
  await exigirAcessoPagina('marketing.configuracoes')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  return (
    <div className="w-full">
      <PageTitle title="Configurações" />
      <div className="app-card flex flex-col items-center justify-center py-16 gap-2" style={{ color: 'var(--color-text-muted)' }}>
        <p className="text-sm">Nenhuma configuração disponível ainda nesta área.</p>
      </div>
    </div>
  )
}
