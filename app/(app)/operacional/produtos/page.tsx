import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getFornecedores, getProducts } from './queries'
import { ProdutosClient } from './components/produtos-client'
import { exigirAcessoPagina } from '@/lib/auth/acesso'

export const dynamic = 'force-dynamic'

export default async function ProdutosPage({
  searchParams,
}: {
  searchParams: Promise<{ abrir?: string }>
}) {
  await exigirAcessoPagina('operacional.produtos')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const cookieStore = await cookies()
  const companyId = cookieStore.get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const [products, fornecedores, params] = await Promise.all([
    getProducts(companyId),
    getFornecedores(companyId),
    searchParams,
  ])

  return (
    <div className="w-full">
      <ProdutosClient products={products} companyId={companyId} fornecedores={fornecedores} abrirId={params.abrir ?? null} />
    </div>
  )
}
