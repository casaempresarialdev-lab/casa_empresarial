import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getMovimentos, getProdutosComEstoque } from './queries'
import { EstoqueClient } from './components/estoque-client'

export const dynamic = 'force-dynamic'

export default async function EstoquePage() {
  await exigirAcessoPagina('operacional.estoque')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const [produtos, movimentos] = await Promise.all([
    getProdutosComEstoque(companyId),
    getMovimentos(companyId),
  ])

  return (
    <div className="w-full">
      <EstoqueClient produtos={produtos} movimentos={movimentos} companyId={companyId} />
    </div>
  )
}
