import { createAdminClient } from '@/lib/supabase/server'
import { hojeIso } from '@/lib/marketing/calendario'
import type {
  ClienteGc, ContatoPv, DataPromocional, LeadGc, OcorrenciaGc, SituacaoOcorrencia, VendaGc,
} from '@/lib/marketing/gestao-clientes'

// Gestão de clientes: tudo vem do que já existe (CRM, Pedidos de Venda, Recebimentos e Contatos),
// mais as 3 tabelas do pós-venda (migration 20261227000136).

const TABELA_AUSENTE = ['42P01', 'PGRST200', 'PGRST205']

export async function getLeadsGc(companyId: string): Promise<LeadGc[]> {
  const { data } = await createAdminClient()
    .from('crm_leads')
    .select('*')
    .eq('company_id', companyId)
    .order('created_at', { ascending: false })
  return (data ?? []).map((l) => ({
    id: l.id, nome: l.nome, etapa: l.etapa, origem: l.origem ?? null, origem_outro: l.origem_outro ?? null,
    interesse: l.interesse ?? null, data_nascimento: l.data_nascimento ?? null,
  }))
}

export async function getClientesGc(companyId: string): Promise<ClienteGc[]> {
  const { data } = await createAdminClient()
    .from('contacts')
    .select('id, nome, tipo, papel, data_nascimento_abertura')
    .eq('company_id', companyId)
    .in('papel', ['cliente', 'ambos'])
    .order('nome')
  return (data ?? []).map((c) => ({ id: c.id, nome: c.nome, tipo: c.tipo, nascimento: c.data_nascimento_abertura ?? null }))
}

export async function getVendasGc(companyId: string): Promise<VendaGc[]> {
  const { data } = await createAdminClient()
    .from('sale_orders')
    .select('id, numero, cliente_id, status, valor_total, data, contacts:cliente_id(nome)')
    .eq('company_id', companyId)
    .order('data', { ascending: false })
  return (data ?? []).map((v) => {
    const c = v.contacts as unknown as { nome: string } | { nome: string }[] | null
    const nome = Array.isArray(c) ? c[0]?.nome : c?.nome
    return { id: v.id, numero: v.numero, cliente_id: v.cliente_id, cliente: nome ?? 'Sem cliente', status: v.status, valor: Number(v.valor_total ?? 0), data: v.data }
  })
}

/**
 * Ocorrências do pós-venda: os recebimentos dos clientes. Em aberto, todos; recebidos, os dos
 * últimos 12 meses (o protótipo mostra o histórico inteiro, mas aqui ele cresce sem limite).
 */
export async function getOcorrenciasGc(companyId: string, clientes: ClienteGc[]): Promise<OcorrenciaGc[]> {
  const nomes = new Map(clientes.map((c) => [c.id, c.nome]))
  if (!nomes.size) return []
  const hoje = hojeIso()
  const umAno = `${+hoje.slice(0, 4) - 1}${hoje.slice(4)}`
  const { data } = await createAdminClient()
    .from('transactions')
    .select('id, descricao, valor, status, contact_id, data_vencimento, data_pagamento, data_competencia')
    .eq('company_id', companyId)
    .eq('tipo', 'recebimento')
    .not('contact_id', 'is', null)
    .or(`status.eq.pendente,and(status.in.(pago,conciliado),data_pagamento.gte.${umAno})`)
    .order('data_vencimento', { ascending: true })
  const ordem: SituacaoOcorrencia[] = ['Em atraso', 'A receber', 'Recebido']
  return (data ?? [])
    .filter((t) => nomes.has(t.contact_id))
    .map((t) => {
      const venc = t.data_vencimento ?? t.data_competencia
      const situacao: SituacaoOcorrencia = t.status !== 'pendente' ? 'Recebido' : venc && venc < hoje ? 'Em atraso' : 'A receber'
      return {
        id: t.id, cliente: nomes.get(t.contact_id)!, descricao: t.descricao, valor: Number(t.valor),
        data: situacao === 'Recebido' ? (t.data_pagamento ?? venc) : venc, situacao,
      }
    })
    .sort((a, b) => ordem.indexOf(a.situacao) - ordem.indexOf(b.situacao))
}

export type PosVendaDados = {
  contatos: ContatoPv[]
  promos: DataPromocional[]
  feitos: string[]
  /** A migration 20261227000136 ainda não foi aplicada */
  semMigration: boolean
}

export async function getPosVenda(companyId: string): Promise<PosVendaDados> {
  const admin = createAdminClient()
  const [c, p, f] = await Promise.all([
    admin.from('posvenda_contatos').select('*').eq('company_id', companyId).order('data', { ascending: false }).order('created_at', { ascending: false }),
    admin.from('datas_promocionais').select('*').eq('company_id', companyId),
    admin.from('lembretes_feitos').select('chave').eq('company_id', companyId),
  ])
  const semMigration = [c.error, p.error, f.error].some((e) => e && TABELA_AUSENTE.includes(e.code))
  return {
    contatos: (c.data ?? []) as ContatoPv[],
    promos: (p.data ?? []) as DataPromocional[],
    feitos: (f.data ?? []).map((x) => x.chave as string),
    semMigration,
  }
}

/** "Feito por": a equipe ativa (Pessoas) e o próprio usuário logado, para quem trabalha sozinho */
export async function getQuemFez(companyId: string, userId: string): Promise<string[]> {
  const admin = createAdminClient()
  const [eq, pf] = await Promise.all([
    admin.from('employees').select('nome').eq('company_id', companyId).in('status', ['experiencia', 'ativo', 'ferias', 'afastado']).order('nome'),
    admin.from('profiles').select('name').eq('id', userId).maybeSingle(),
  ])
  const nomes = (eq.data ?? []).map((e) => (e.nome as string).trim()).filter(Boolean)
  const eu = (pf.data?.name as string | undefined)?.trim()
  return [...new Set([...(eu ? [eu] : []), ...nomes])]
}
