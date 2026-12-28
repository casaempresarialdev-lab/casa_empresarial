import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getProdutosComEstoque } from '../queries'
import { AcertoPage } from '../components/acerto-page'

export const dynamic = 'force-dynamic'

export default async function NovoAcertoPage() {
  await exigirAcessoPagina('operacional.estoque')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const produtos = await getProdutosComEstoque(companyId)

  return (
    <div className="w-full">
      <AcertoPage companyId={companyId} produtos={produtos} />
    </div>
  )
}
