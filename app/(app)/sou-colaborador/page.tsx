import Link from 'next/link'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { Icon } from '@/components/ui/icon'
import { getPermissoes } from '@/lib/auth/acesso'
import { getAtalhos } from '@/lib/atalhos'

export const dynamic = 'force-dynamic'

const fmt = (d: string | null) => (d ? d.split('-').reverse().join('/') : null)

// Entrada do modo colaborador (quem também usa a gestão): uma ficha resumida e as opções do "Sou colaborador"
export default async function SouColaboradorPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const companyId = (await cookies()).get('active_company_id')?.value
  if (!companyId) redirect('/dashboard')

  const admin = createAdminClient()
  const [{ data: ficha }, { data: perfil }, acesso] = await Promise.all([
    admin.from('employees').select('id, nome, cargo, departamento, data_admissao, foto_path')
      .eq('company_id', companyId).eq('profile_id', user.id).not('status', 'in', '(inativo,demitido)').limit(1).maybeSingle(),
    admin.from('profiles').select('name, avatar_url').eq('id', user.id).maybeSingle(),
    getPermissoes(companyId),
  ])
  const atalhos = await getAtalhos({ companyId, profileId: user.id, colaborador: false, permissoes: acesso.permissoes })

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
    <div className="w-full max-w-3xl">
      <div className="app-card p-6 flex flex-col sm:flex-row items-center sm:items-start gap-5 animate-enter">
        <span className="w-20 h-20 rounded-full overflow-hidden flex items-center justify-center shrink-0 text-2xl font-bold"
          style={{ backgroundColor: 'var(--color-brand-light)', color: 'var(--color-brand)' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {foto ? <img src={foto} alt={nome} className="w-full h-full object-cover" /> : nome.charAt(0).toUpperCase()}
        </span>
        <div className="flex-1 min-w-0 text-center sm:text-left">
          <p className="text-xs font-semibold tracking-wider" style={{ color: 'var(--color-brand)' }}>SOU COLABORADOR</p>
          <h1 className="text-2xl font-extrabold mt-0.5" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>Olá, {nome.split(' ')[0]}</h1>
          {detalhes.length > 0 && <p className="text-sm mt-1" style={{ color: 'var(--color-text-muted)' }}>{detalhes.join(' · ')}</p>}
          <p className="text-sm mt-3" style={{ color: 'var(--color-text-secondary)' }}>
            Você está vendo o sistema como colaborador. Para voltar às áreas da gestão, use “Voltar para a gestão” no menu.
          </p>
        </div>
      </div>

      {atalhos.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
          {atalhos.map((a) => (
            <Link key={a.href} href={a.href} className="app-card px-5 py-4 flex items-center gap-3 hover:ring-1 hover:ring-[var(--color-brand)] transition-shadow">
              <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: 'var(--color-brand-light)', color: 'var(--color-brand)' }}>
                <Icon name={a.icon} size={20} />
              </span>
              <span className="text-sm font-semibold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{a.label}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
