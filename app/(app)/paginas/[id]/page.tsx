import { cookies } from 'next/headers'
import { redirect, notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { semAcesso } from '@/lib/auth/acesso'
import { GRUPO_DASHBOARD_KEY } from '@/lib/menu-customizado/types'
import { getPagina, getRegistros, getPastasEDocumentos, getPaginasParaIndicador } from '../queries'
import { PaginaCustomizadaClient } from './components/pagina-client'

export const dynamic = 'force-dynamic'

export default async function PaginaCustomizadaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const pagina = await getPagina(id, companyId)
  if (!pagina) notFound()

  const negado = await semAcesso(GRUPO_DASHBOARD_KEY[pagina.grupo], companyId)
  if (negado) redirect('/dashboard')

  const [registros, pastasDocs, paginasIndicador] = await Promise.all([
    pagina.tipo === 'lista' || pagina.tipo === 'kanban' || pagina.tipo === 'form' ? getRegistros(id) : Promise.resolve([]),
    pagina.tipo === 'docs' ? getPastasEDocumentos(id) : Promise.resolve({ pastas: [], documentos: [] }),
    pagina.tipo === 'painel' ? getPaginasParaIndicador(companyId) : Promise.resolve([]),
  ])

  // Painel: resolve cada indicador de contagem/soma a partir dos registros da página referenciada
  let valoresIndicadores: Record<string, number> = {}
  if (pagina.tipo === 'painel') {
    const indicadores = (pagina.config as { indicadores?: { id: string; fonte: string; paginaRefId?: string; campoRefId?: string }[] }).indicadores ?? []
    const paginaIds = [...new Set(indicadores.map((i) => i.paginaRefId).filter((v): v is string => !!v))]
    const registrosPorPagina = new Map(await Promise.all(paginaIds.map(async (pid) => [pid, await getRegistros(pid)] as const)))
    const entradas = indicadores.map((ind) => {
      if (ind.fonte === 'manual' || !ind.paginaRefId) return [ind.id, 0] as const
      const regs = registrosPorPagina.get(ind.paginaRefId) ?? []
      if (ind.fonte === 'contagem') return [ind.id, regs.length] as const
      const soma = regs.reduce((acc, r) => acc + (parseFloat(String(r.dados[ind.campoRefId ?? ''] ?? '0').replace(',', '.')) || 0), 0)
      return [ind.id, soma] as const
    })
    valoresIndicadores = Object.fromEntries(entradas)
  }

  return (
    <div className="w-full">
      <PaginaCustomizadaClient
        pagina={pagina}
        companyId={companyId}
        registros={registros}
        pastas={pastasDocs.pastas}
        documentos={pastasDocs.documentos}
        paginasIndicador={paginasIndicador}
        valoresIndicadores={valoresIndicadores}
      />
    </div>
  )
}
