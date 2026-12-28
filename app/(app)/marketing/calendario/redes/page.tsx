import { redirect } from 'next/navigation'

// Link do caminho (breadcrumb): leva para a aba "redes" do Calendário Editorial
export default function Page() {
  redirect('/marketing/calendario?aba=redes')
}
