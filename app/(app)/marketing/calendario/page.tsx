import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getConteudosMarketing, getIdeiasMarketing, getRegistrosRedes } from './queries'
import { CalendarioClient, type AbaCed } from './components/calendario-client'

export const dynamic = 'force-dynamic'

// Calendário Editorial: abas Agenda, Ideias e Redes sociais (protótipo do Rodrigo, item 2 do PDF)
export default async function CalendarioEditorialPage({
  searchParams,
}: {
  searchParams: Promise<{ aba?: string; dia?: string }>
}) {
  await exigirAcessoPagina('marketing.calendario')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const [conteudos, ideias, registros, params] = await Promise.all([
    getConteudosMarketing(companyId),
    getIdeiasMarketing(companyId),
    getRegistrosRedes(companyId),
    searchParams,
  ])
  const aba: AbaCed = params.aba === 'ideias' || params.aba === 'redes' ? params.aba : 'agenda'

  return (
    <div className="w-full">
      <CalendarioClient
        key={`${aba}-${params.dia ?? ''}`}
        conteudos={conteudos}
        ideias={ideias}
        registros={registros}
        companyId={companyId}
        aba={aba}
        dia={params.dia ?? null}
      />
    </div>
  )
}
