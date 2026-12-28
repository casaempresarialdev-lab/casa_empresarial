import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { calcularLembretes } from '@/lib/marketing/gestao-clientes'
import { getPlanos } from '../planejamento/queries'
import { getClientesGc, getLeadsGc, getOcorrenciasGc, getPosVenda, getQuemFez, getVendasGc } from './queries'
import { GestaoClientesClient, type AbaGc } from './components/gestao-clientes-client'

export const dynamic = 'force-dynamic'

// Gestão de clientes: abas Jornada do cliente, Pós-venda e Matriz SWOT (protótipo do Rodrigo, item 3 do PDF)
export default async function GestaoClientesPage({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  await exigirAcessoPagina('marketing.gestao-clientes')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const [leads, clientes, vendas, posVenda, quemFez, planos, params] = await Promise.all([
    getLeadsGc(companyId),
    getClientesGc(companyId),
    getVendasGc(companyId),
    getPosVenda(companyId),
    getQuemFez(companyId, user.id),
    getPlanos(companyId),
    searchParams,
  ])
  const ocorrencias = await getOcorrenciasGc(companyId, clientes)

  // Aniversário de lead: os que estão no funil (convertido já virou cliente; não confirmado saiu)
  const leadsAtivos = leads.filter((l) => l.etapa !== 'convertido' && l.etapa !== 'nao_confirmado')
  const lembretes = calcularLembretes({ vendas, clientes, leads: leadsAtivos, promos: posVenda.promos, feitos: new Set(posVenda.feitos) })

  const aba: AbaGc = params.aba === 'pos' || params.aba === 'swot' ? params.aba : 'jornada'

  return (
    <div className="w-full">
      <GestaoClientesClient
        key={aba}
        aba={aba}
        companyId={companyId}
        leads={leads}
        clientes={clientes}
        vendas={vendas}
        ocorrencias={ocorrencias}
        contatos={posVenda.contatos}
        lembretes={lembretes}
        quemFez={quemFez}
        semMigration={posVenda.semMigration}
        planos={planos}
      />
    </div>
  )
}
