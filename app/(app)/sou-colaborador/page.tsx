import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { InicioColaborador } from '@/components/modules/dashboard/inicio-colaborador'

export const dynamic = 'force-dynamic'

// Entrada do modo colaborador (quem também usa a gestão). O /dashboard mostra a mesma tela quando o modo está ligado.
export default async function SouColaboradorPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/dashboard')
  return <InicioColaborador companyId={companyId} profileId={user.id} />
}
