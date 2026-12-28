import { redirect } from 'next/navigation'

// Link do caminho (breadcrumb): leva para a aba "ideias" do Calendário Editorial
export default function Page() {
  redirect('/marketing/calendario?aba=ideias')
}
