import { createAdminClient } from '@/lib/supabase/server'
import { SolicitacaoForm } from './components/solicitacao-form'

export const dynamic = 'force-dynamic'

function Mensagem({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="text-center max-w-sm">
        <h1 className="text-xl font-bold mb-2" style={{ fontFamily: 'Manrope', color: '#1F2937' }}>{titulo}</h1>
        <p className="text-sm" style={{ color: '#6B7280' }}>{texto}</p>
      </div>
    </div>
  )
}

export default async function SolicitacaoPublicaPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const admin = createAdminClient()

  const { data: company } = await admin
    .from('companies')
    .select('nome_fantasia, razao_social, logo_url, cor_primaria')
    .eq('solicitacao_token', token)
    .maybeSingle()

  if (!company) return <Mensagem titulo="Link não encontrado" texto="Este link não existe ou foi removido." />

  const empresa = company.nome_fantasia || company.razao_social || 'Empresa'
  const cor = company.cor_primaria || null
  const tema = (cor
    ? { '--color-brand': cor, '--color-primary-dark': cor, '--color-brand-light': `color-mix(in srgb, ${cor} 12%, white)` }
    : {}) as React.CSSProperties

  return (
    <main className="max-w-2xl mx-auto px-4 py-10 flex flex-col gap-6" style={tema}>
      <header className="flex items-center">
        {company.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={company.logo_url} alt={empresa} className="h-12 w-auto max-w-[180px] object-contain" />
        ) : (
          <span className="text-base font-semibold" style={{ color: 'var(--color-text-secondary)' }}>{empresa}</span>
        )}
      </header>

      <section className="app-card p-6">
        <h1 className="text-2xl font-extrabold mb-1" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>
          Solicitar pagamento ou recebimento
        </h1>
        <p className="text-sm mb-4" style={{ color: 'var(--color-text-muted)' }}>
          Preencha os dados abaixo. A equipe financeira da {empresa} vai revisar antes de confirmar.
        </p>
        <SolicitacaoForm token={token} empresa={empresa} />
      </section>
    </main>
  )
}
