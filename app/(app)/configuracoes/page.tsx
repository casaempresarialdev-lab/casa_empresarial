import { redirect } from 'next/navigation'

// Configurações virou Personalização (menu do usuário); as abas de RH foram para Pessoas → Configurações.
// O código dos formulários continua nesta pasta (components/ e actions).
export default function ConfiguracoesPage() {
  redirect('/personalizacao')
}
