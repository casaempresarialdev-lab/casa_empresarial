import type { Metadata } from 'next'
import { Toaster } from '@/components/ui/toaster'

export const metadata: Metadata = {
  title: 'Solicitação de pagamento/recebimento',
  robots: 'noindex',
}

export default function SolicitacaoPublicaLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#FAF8F9' }}>
      {children}
      <Toaster />
    </div>
  )
}
