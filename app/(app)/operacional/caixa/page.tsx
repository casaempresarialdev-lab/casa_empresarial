import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { getActiveCashSession, getCashSessionSummary, getCashSessionsHistory, dinheiroEsperado } from '../frente-de-caixa/queries'
import { CaixaClient } from './components/caixa-client'

export const dynamic = 'force-dynamic'

// Operacional > Caixa (protótipo): abre e fecha o caixa, entradas e saídas de dinheiro, resumo do caixa
// aberto e caixas fechados. A tela de venda (/operacional/frente-de-caixa) só abre com o caixa aberto.
export default async function CaixaPage() {
  await exigirAcessoPagina('operacional.frente-de-caixa')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const [sessao, historico] = await Promise.all([
    getActiveCashSession(companyId, user.id),
    getCashSessionsHistory(companyId),
  ])
  const resumo = sessao ? await getCashSessionSummary(sessao.id) : null

  return (
    <div className="w-full">
      <CaixaClient
        companyId={companyId}
        sessao={sessao}
        resumo={resumo}
        esperado={sessao && resumo ? dinheiroEsperado(sessao, resumo) : 0}
        fechados={historico.filter((s) => s.status === 'fechada')}
      />
    </div>
  )
}
