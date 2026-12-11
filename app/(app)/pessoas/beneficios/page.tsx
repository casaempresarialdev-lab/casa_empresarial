import { cookies } from 'next/headers'
import { redirect, notFound } from 'next/navigation'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getViewerContext } from '@/lib/auth/viewer'
import { getCompanyBenefits, getEmployeesWithBenefits } from './queries'
import { BeneficiosClient } from './components/beneficios-client'
import { getCustosDoMes, mesAnoDosParams } from '../folha-de-pagamento/queries-custos'
import { MeusBeneficios } from './components/meus-beneficios'
import { exigirAcessoPagina } from '@/lib/auth/acesso'

export const dynamic = 'force-dynamic'

export default async function BeneficiosPage({ searchParams }: { searchParams: Promise<{ mes?: string; ano?: string }> }) {
  await exigirAcessoPagina('pessoas.beneficios')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const cookieStore = await cookies()
  const companyId = cookieStore.get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const viewer = await getViewerContext(companyId)

  const [benefits, employees] = await Promise.all([
    getCompanyBenefits(companyId),
    getEmployeesWithBenefits(companyId),
  ])

  if (viewer?.isColaborador) {
    const me = employees.find(e => e.id === viewer.myEmployeeId)
    if (!me) notFound()
    return (
      <div className="w-full">
        <MeusBeneficios employee={me} benefits={benefits} />
      </div>
    )
  }

  // Mês escolhido (?mes=&ano=): mesmo cálculo da Folha de Pagamento daquele mês
  const mesAno = mesAnoDosParams(await searchParams)
  const custos = await getCustosDoMes(companyId, mesAno)

  // Fotos em bucket privado: links temporários (1h). Mês fechado pode ter quem já saiu: busca pelos ids da folha.
  const admin = createAdminClient()
  const photoUrls: Record<string, string> = {}
  const ids = custos.pessoas.map((p) => p.id)
  const { data: fotos } = ids.length ? await admin.from('employees').select('id, foto_path').in('id', ids).not('foto_path', 'is', null) : { data: [] }
  await Promise.all(((fotos ?? []) as { id: string; foto_path: string }[]).map(async (e) => {
    const { data } = await admin.storage.from('documentos').createSignedUrl(e.foto_path, 3600)
    if (data?.signedUrl) photoUrls[e.id] = data.signedUrl
  }))

  return (
    <div className="w-full">
      <BeneficiosClient companyId={companyId} benefits={benefits} custos={custos} photoUrls={photoUrls} />
    </div>
  )
}
