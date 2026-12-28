import { redirect } from 'next/navigation'

// "Métricas de Redes Sociais" virou a aba "redes" do Calendário Editorial (protótipo do Rodrigo, item 2 do PDF)
export default function Page() {
  redirect('/marketing/calendario?aba=redes')
}
