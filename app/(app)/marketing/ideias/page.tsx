import { redirect } from 'next/navigation'

// "Banco de Ideias" virou a aba "ideias" do Calendário Editorial (protótipo do Rodrigo, item 2 do PDF)
export default function Page() {
  redirect('/marketing/calendario?aba=ideias')
}
