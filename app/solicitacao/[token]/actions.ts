'use server'

import { headers } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/server'
import { solicitacaoSchema } from '@/lib/validations/solicitacao'

const MAX_POR_HORA = 10

async function ipDoCliente() {
  const h = await headers()
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || null
}

function parseMoney(v: string): number {
  return parseFloat(v.replace(/\./g, '').replace(',', '.')) || 0
}

export async function enviarSolicitacaoAction(token: string, dados: unknown) {
  const parsed = solicitacaoSchema.safeParse(dados)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  // Robô preencheu o campo escondido: responde como enviado, sem gravar
  if (parsed.data.site) return { success: true as const }

  const admin = createAdminClient()
  const { data: company } = await admin
    .from('companies')
    .select('id')
    .eq('solicitacao_token', token)
    .maybeSingle()

  if (!company) return { error: 'Este link não existe ou foi removido.' }

  const ip = await ipDoCliente()
  if (ip) {
    const umaHoraAtras = new Date(Date.now() - 3_600_000).toISOString()
    const { count } = await admin
      .from('payment_requests')
      .select('id', { count: 'exact', head: true })
      .eq('company_id', company.id)
      .eq('aceite_ip', ip)
      .gte('created_at', umaHoraAtras)
    if ((count ?? 0) >= MAX_POR_HORA) return { error: 'Muitos envios em pouco tempo. Tente novamente mais tarde.' }
  }

  const { error } = await admin.from('payment_requests').insert({
    company_id:          company.id,
    tipo:                parsed.data.tipo,
    descricao:           parsed.data.descricao,
    valor:               parseMoney(parsed.data.valor),
    data_desejada:       parsed.data.data_desejada || null,
    solicitante_nome:    parsed.data.solicitante_nome,
    solicitante_contato: parsed.data.solicitante_contato || null,
    observacao:          parsed.data.observacao || null,
    aceite_ip:           ip,
  })

  if (error) return { error: 'Não foi possível enviar a solicitação. Tente novamente.' }
  return { success: true as const }
}
