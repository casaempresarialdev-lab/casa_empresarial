import { cookies } from 'next/headers'
import { redirect, notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getFornecedores, getProductById } from '../../queries'
import { ProdutoFormPage } from '../../components/produto-form-page'

export const dynamic = 'force-dynamic'

export default async function EditarProdutoPage({ params }: { params: Promise<{ id: string }> }) {
  await exigirAcessoPagina('operacional.produtos')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const { id } = await params
  const [product, fornecedores] = await Promise.all([getProductById(id, companyId), getFornecedores(companyId)])
  if (!product) notFound()

  return (
    <div className="w-full">
      <ProdutoFormPage companyId={companyId} product={product} fornecedores={fornecedores} />
    </div>
  )
}
