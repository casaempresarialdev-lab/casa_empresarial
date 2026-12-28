import { cookies } from 'next/headers'
import { redirect, notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getFornecedores, getProductById } from '../queries'
import { ProdutoPage } from '../components/produto-page'

export const dynamic = 'force-dynamic'

export default async function ProdutoViewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ de?: string }>
}) {
  await exigirAcessoPagina('operacional.produtos')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const [{ id }, { de }] = await Promise.all([params, searchParams])
  const [product, fornecedores] = await Promise.all([getProductById(id, companyId), getFornecedores(companyId)])
  if (!product) notFound()

  const fornecedor = fornecedores.find((f) => f.id === product.fornecedor_principal_id)?.nome ?? null

  return (
    <div className="w-full">
      <ProdutoPage product={product} fornecedor={fornecedor} vindoDoEstoque={de === 'estoque'} />
    </div>
  )
}
