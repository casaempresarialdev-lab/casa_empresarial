import { cookies } from 'next/headers'
import { redirect, notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getContacts, getFuncionarios, getProdutosServicos, getServiceOrder } from '../../queries'
import { OrdemServicoFormPage } from '../../components/ordem-servico-form-page'
import { exigirAcessoPagina } from '@/lib/auth/acesso'

export const dynamic = 'force-dynamic'

interface Props {
  params: Promise<{ id: string }>
}

export default async function EditarOrdemServicoPage({ params }: Props) {
  await exigirAcessoPagina('operacional.ordens-de-servico')

  const { id } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const cookieStore = await cookies()
  const companyId = cookieStore.get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const [order, contacts, funcionarios, produtos] = await Promise.all([
    getServiceOrder(id, companyId),
    getContacts(companyId),
    getFuncionarios(companyId),
    getProdutosServicos(companyId),
  ])
  if (!order) notFound()

  return (
    <div className="w-full">
      <OrdemServicoFormPage companyId={companyId} order={order} contacts={contacts} funcionarios={funcionarios} produtos={produtos} />
    </div>
  )
}
