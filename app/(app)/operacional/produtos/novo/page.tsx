import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getFornecedores } from '../queries'
import { ProdutoFormPage } from '../components/produto-form-page'

export const dynamic = 'force-dynamic'

export default async function NovoProdutoPage() {
  await exigirAcessoPagina('operacional.produtos')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const fornecedores = await getFornecedores(companyId)

  return (
    <div className="w-full">
      <ProdutoFormPage companyId={companyId} product={null} fornecedores={fornecedores} />
    </div>
  )
}
