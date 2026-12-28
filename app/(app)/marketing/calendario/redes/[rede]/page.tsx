import { cookies } from 'next/headers'
import { redirect, notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { ehRedeCed } from '@/lib/marketing/calendario'
import { getRegistrosRedes } from '../../queries'
import { RedePage } from '../../components/rede-page'

export const dynamic = 'force-dynamic'

export default async function RedeRoute({ params }: { params: Promise<{ rede: string }> }) {
  await exigirAcessoPagina('marketing.calendario')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const { rede } = await params
  if (!ehRedeCed(rede)) notFound()
  const registros = await getRegistrosRedes(companyId, rede)
  // Rede sem nenhum registro: volta para a aba Redes sociais
  if (!registros.length) redirect('/marketing/calendario?aba=redes')

  return (
    <div className="w-full">
      <RedePage key={rede} rede={rede} registros={registros} companyId={companyId} />
    </div>
  )
}
