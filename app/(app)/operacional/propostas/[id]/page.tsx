import { cookies } from 'next/headers'
import { redirect, notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getCompany } from '../../../empresa/queries'
import { getProposalTemplateById } from '../queries'
import { EditorProposta } from '../components/editor-proposta'
import { exigirAcessoPagina } from '@/lib/auth/acesso'
import { enderecoEmpresa } from '@/lib/propostas/types'

export const dynamic = 'force-dynamic'

interface Props {
  params: Promise<{ id: string }>
}

export default async function ModeloPropostaPage({ params }: Props) {
  await exigirAcessoPagina('operacional.propostas')

  const { id } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const cookieStore = await cookies()
  const companyId = cookieStore.get('active_company_id')?.value
  if (!companyId) redirect('/empresa')

  const [template, company] = await Promise.all([
    getProposalTemplateById(id, companyId),
    getCompany(companyId),
  ])
  if (!template) notFound()

  return (
    <div className="w-full">
      <EditorProposta
        companyId={companyId}
        template={template}
        empresa={{
          nome: company?.nome_fantasia || company?.razao_social || '',
          cnpj: company?.cnpj ?? '',
          logo_url: company?.logo_url ?? null,
          endereco: enderecoEmpresa(company),
        }}
      />
    </div>
  )
}
