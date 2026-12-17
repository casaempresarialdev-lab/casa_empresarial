import type { Metadata } from 'next'
import { Toaster } from '@/components/ui/toaster'

export const metadata: Metadata = {
  title: 'Formulário',
  robots: 'noindex',
}

export default function FormularioPublicoLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#FAF8F9' }}>
      {children}
      <Toaster />
    </div>
  )
}
