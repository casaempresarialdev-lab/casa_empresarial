import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient, createAdminClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const fmt = (d: string | null) => (d ? d.split('-').reverse().join('/') : null)

// Entrada do modo colaborador (quem também usa a gestão): uma ficha resumida; as opções ficam no menu lateral
export default async function SouColaboradorPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/dashboard')

  const admin = createAdminClient()
  const [{ data: ficha }, { data: perfil }] = await Promise.all([
    admin.from('employees').select('id, nome, cargo, departamento, data_admissao, foto_path')
      .eq('company_id', companyId).eq('profile_id', user.id).not('status', 'in', '(inativo,demitido)').limit(1).maybeSingle(),
    admin.from('profiles').select('name, avatar_url').eq('id', user.id).maybeSingle(),
  ])

  let foto: string | null = (perfil?.avatar_url as string | null) ?? null
  if (ficha?.foto_path) {
    const { data } = await admin.storage.from('documentos').createSignedUrl(ficha.foto_path as string, 3600)
    foto = data?.signedUrl ?? foto
  }
  const nome = (ficha?.nome as string | undefined) ?? (perfil?.name as string | undefined) ?? 'Colaborador'
  const detalhes = [
    ficha?.cargo as string | null,
    ficha?.departamento as string | null,
    ficha?.data_admissao ? `Na empresa desde ${fmt(ficha.data_admissao as string)}` : null,
  ].filter(Boolean)

  return (
    <div className="w-full">
      <div className="app-card p-5 sm:p-8 flex flex-col sm:flex-row items-center gap-4 sm:gap-6 animate-enter">
        <span className="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden flex items-center justify-center shrink-0 text-2xl font-bold"
          style={{ backgroundColor: 'var(--color-brand-light)', color: 'var(--color-brand)' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {foto ? <img src={foto} alt={nome} className="w-full h-full object-cover" /> : nome.charAt(0).toUpperCase()}
        </span>
        <div className="flex-1 min-w-0 text-center sm:text-left">
          <p className="text-xs font-semibold tracking-wider" style={{ color: 'var(--color-brand)' }}>SOU COLABORADOR</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-0.5 break-words" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>Olá, {nome.split(' ')[0]}</h1>
          {detalhes.length > 0 && <p className="text-sm mt-1" style={{ color: 'var(--color-text-muted)' }}>{detalhes.join(' · ')}</p>}
          <p className="text-sm mt-3" style={{ color: 'var(--color-text-secondary)' }}>
            Você está vendo o sistema como colaborador. Use as opções do menu ao lado; para voltar às áreas da gestão, toque em “Voltar para a gestão”.
          </p>
        </div>
      </div>

    </div>
  )
}
