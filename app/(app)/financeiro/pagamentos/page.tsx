import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getPagamentos } from './queries'
import { PagamentosClient } from './components/pagamentos-client'

export const dynamic = 'force-dynamic'

export default async function PagamentosPage() {
  await exigirAcessoPagina('financeiro.pagamentos')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const pagamentos = await getPagamentos(companyId)

  return (
    <div className="w-full">
      <PagamentosClient pagamentos={pagamentos} />
    </div>
  )
}
