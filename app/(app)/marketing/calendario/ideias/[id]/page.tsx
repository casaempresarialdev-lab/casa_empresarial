import { cookies } from 'next/headers'
import { redirect, notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getIdeiaById } from '../../queries'
import { IdeiaFicha } from '../../components/ideia-ficha'

export const dynamic = 'force-dynamic'

export default async function IdeiaRoute({ params }: { params: Promise<{ id: string }> }) {
  await exigirAcessoPagina('marketing.calendario')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const { id } = await params
  const ideia = await getIdeiaById(id, companyId)
  if (!ideia) notFound()

  return (
    <div className="w-full">
      <IdeiaFicha key={ideia.id} ideia={ideia} companyId={companyId} />
    </div>
  )
}
