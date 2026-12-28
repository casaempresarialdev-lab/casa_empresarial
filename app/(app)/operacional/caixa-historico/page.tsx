import { redirect } from 'next/navigation'

// O histórico de caixa agora é o cartão "Caixas fechados" da página Caixa
export default function CaixaHistoricoPage() {
  redirect('/operacional/caixa')
}
