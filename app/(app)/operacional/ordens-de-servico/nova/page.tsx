import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getContacts, getFuncionarios, getProdutosServicos } from '../queries'
import { OrdemServicoFormPage } from '../components/ordem-servico-form-page'
import { exigirAcessoPagina } from '@/lib/auth/acesso'

export const dynamic = 'force-dynamic'

export default async function NovaOrdemServicoPage() {
  await exigirAcessoPagina('operacional.ordens-de-servico')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const cookieStore = await cookies()
  const companyId = cookieStore.get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const [contacts, funcionarios, produtos] = await Promise.all([
    getContacts(companyId),
    getFuncionarios(companyId),
    getProdutosServicos(companyId),
  ])

  return (
    <div className="w-full">
      <OrdemServicoFormPage companyId={companyId} order={null} contacts={contacts} funcionarios={funcionarios} produtos={produtos} />
    </div>
  )
}
