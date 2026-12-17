import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { renderPropostaHtml } from '@/lib/propostas/render'
import { BLOCOS_PADRAO, enderecoEmpresa, type PropostaBloco, type PropostaContexto } from '@/lib/propostas/types'

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const admin = createAdminClient()

  const { data: order } = await admin
    .from('service_orders')
    .select('numero, itens, company_id, proposal_template_id, cliente:contacts(nome, cpf_cnpj, tipo)')
    .eq('proposta_token', token)
    .maybeSingle<{
      numero: number
      itens: { descricao: string; valor: number }[]
      company_id: string
      proposal_template_id: string | null
      cliente: { nome: string; cpf_cnpj: string | null; tipo: string } | null
    }>()

  if (!order) return new NextResponse('Proposta não encontrada.', { status: 404 })

  const { data: company } = await admin
    .from('companies')
    .select('nome_fantasia, razao_social, cnpj, logo_url, logradouro, numero, bairro, cidade, uf')
    .eq('id', order.company_id)
    .maybeSingle()

  const ctx: PropostaContexto = {
    empresa: {
      nome: company?.nome_fantasia || company?.razao_social || '',
      cnpj: company?.cnpj ?? '',
      logo_url: company?.logo_url ?? null,
      endereco: enderecoEmpresa(company ?? null),
    },
    cliente: {
      tipoLabel: order.cliente?.tipo === 'PJ' ? 'Razão Social' : 'Nome',
      nome: order.cliente?.nome ?? '—',
      documentoLabel: order.cliente?.tipo === 'PJ' ? 'CNPJ' : 'CPF',
      documento: order.cliente?.cpf_cnpj ?? '—',
    },
    itens: order.itens ?? [],
  }

  let nome = `Proposta OS #${String(order.numero).padStart(3, '0')}`
  let blocos: PropostaBloco[] = BLOCOS_PADRAO

  if (order.proposal_template_id) {
    const { data: tpl } = await admin.from('proposal_templates').select('nome, blocos').eq('id', order.proposal_template_id).maybeSingle()
    if (tpl) { nome = tpl.nome; blocos = tpl.blocos as PropostaBloco[] }
  }

  const html = renderPropostaHtml(nome, blocos, ctx)
  return new NextResponse(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
}
