import { createAdminClient } from '@/lib/supabase/server'
import { fetchAll } from '@/lib/supabase/fetch-all'
import { ETAPA_FINAL } from '../ordens-de-servico/etapas'
import { generateRange, type ScheduleRule, type ScheduleException } from '@/lib/escala/generate'
import type { FeriadoEmpresa } from '@/lib/escala/feriados'
import type { CommissionRule, VendedorComissao } from './types'

export type { CommissionBase, CommissionTipo, CommissionRule, VendedorComissao } from './types'
export { BASE_LABEL, BASES_REGRA_PADRAO, BASES_REGRA_FUNCIONARIO } from './types'

const RULE_SELECT = 'id, employee_id, tipo, base, percentual, valor_fixo, ativo'

export async function getCommissionRules(companyId: string): Promise<CommissionRule[]> {
  const admin = createAdminClient()
  const { data, error } = await admin.from('commission_rules').select(RULE_SELECT).eq('company_id', companyId)
  if (error) throw error
  return (data ?? []) as CommissionRule[]
}

export async function getFuncionariosComissao(companyId: string): Promise<{ id: string; nome: string }[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('employees')
    .select('id, nome')
    .eq('company_id', companyId)
    .in('status', ['ativo', 'experiencia'])
    .order('nome', { ascending: true })
  if (error) throw error
  return (data ?? []) as { id: string; nome: string }[]
}

type ItemPedido = { product_id: string | null; qtd: number; subtotal: number }

/**
 * "Por vendedor" no período: soma Pedidos de Venda (status entregue, por vendedor_id) e Ordens de
 * Serviço (etapa concluída, não cancelada, por funcionario_id). PDV fica de fora — hoje não tem
 * vendedor atribuído. Lucro líquido usa o custo ATUAL do produto (sem histórico de custo na venda).
 */
export async function getComissoesPorVendedor(companyId: string, startDate: string, endDate: string): Promise<VendedorComissao[]> {
  const admin = createAdminClient()

  const [employeesRes, rulesRes, saleOrders, serviceOrders] = await Promise.all([
    admin.from('employees').select('id, nome').eq('company_id', companyId).in('status', ['ativo', 'experiencia']),
    admin.from('commission_rules').select(RULE_SELECT).eq('company_id', companyId),
    fetchAll((from, to) =>
      admin
        .from('sale_orders')
        .select('vendedor_id, valor_total, itens, data, data_entrega')
        .eq('company_id', companyId)
        .eq('status', 'entregue')
        .not('vendedor_id', 'is', null)
        .order('id')
        .range(from, to),
    ),
    fetchAll((from, to) =>
      admin
        .from('service_orders')
        .select('funcionario_id, valor_total, data, execucao_concluida_em')
        .eq('company_id', companyId)
        .eq('etapa', ETAPA_FINAL)
        .eq('cancelada', false)
        .not('funcionario_id', 'is', null)
        .order('id')
        .range(from, to),
    ),
  ])

  if (employeesRes.error) throw employeesRes.error
  if (rulesRes.error) throw rulesRes.error

  const pedidosNoPeriodo = saleOrders.filter((p) => {
    const data = (p.data_entrega as string | null) ?? (p.data as string)
    return data >= startDate && data <= endDate
  })
  const osNoPeriodo = serviceOrders.filter((o) => {
    const data = (o.execucao_concluida_em as string | null)?.slice(0, 10) ?? (o.data as string)
    return data >= startDate && data <= endDate
  })

  // Custo dos produtos vendidos (lucro líquido) — custo atual, sem histórico na venda
  const productIds = [...new Set(
    pedidosNoPeriodo.flatMap((p) => (p.itens as ItemPedido[] ?? []).map((i) => i.product_id).filter((id): id is string => !!id)),
  )]
  const custoPorProduto = new Map<string, number>()
  if (productIds.length > 0) {
    const { data: produtos } = await admin.from('products').select('id, preco_custo').in('id', productIds)
    for (const p of produtos ?? []) custoPorProduto.set(p.id, Number(p.preco_custo ?? 0))
  }

  const porFuncionario = new Map<string, { produtos: number; custoProdutos: number; servicos: number }>()
  function linha(employeeId: string) {
    let l = porFuncionario.get(employeeId)
    if (!l) { l = { produtos: 0, custoProdutos: 0, servicos: 0 }; porFuncionario.set(employeeId, l) }
    return l
  }

  for (const p of pedidosNoPeriodo) {
    const l = linha(p.vendedor_id as string)
    l.produtos += Number(p.valor_total ?? 0)
    for (const item of (p.itens as ItemPedido[] ?? [])) {
      const custoUnit = item.product_id ? (custoPorProduto.get(item.product_id) ?? 0) : 0
      l.custoProdutos += custoUnit * Number(item.qtd ?? 0)
    }
  }
  for (const o of osNoPeriodo) {
    const l = linha(o.funcionario_id as string)
    l.servicos += Number(o.valor_total ?? 0)
  }

  const employees = (employeesRes.data ?? []) as { id: string; nome: string }[]
  const rules = (rulesRes.data ?? []) as CommissionRule[]
  const regraPadrao = rules.find((r) => r.employee_id === null) ?? null
  const regraPorFuncionario = new Map(rules.filter((r) => r.employee_id).map((r) => [r.employee_id as string, r]))

  // Escala: só busca dias trabalhados de quem tem regra de valor fixo por dia
  const precisaEscala = employees.filter((e) => (regraPorFuncionario.get(e.id)?.tipo ?? regraPadrao?.tipo) === 'valor_fixo_dia')
  const diasTrabalhados = new Map<string, number>()
  if (precisaEscala.length > 0) {
    const [rulesRaw, exceptionsRaw, feriados] = await Promise.all([
      admin.from('employee_schedule_rules').select('id, employee_id, data_inicio, data_fim, hora_entrada, hora_saida, hora_almoco_inicio, hora_almoco_fim, tipo_escala, dias_folga, data_referencia, ciclo_trabalho_dias, ciclo_folga_dias, folga_patterns').eq('company_id', companyId),
      admin.from('employee_schedule_exceptions').select('id, employee_id, data, tipo, observacao').eq('company_id', companyId).gte('data', startDate).lte('data', endDate),
      admin.from('company_holidays').select('id, data, nome, tipo, recorrente').eq('company_id', companyId),
    ])
    const todasRegras = (rulesRaw.data ?? []) as unknown as ScheduleRule[]
    const todasExcecoes = (exceptionsRaw.data ?? []) as unknown as ScheduleException[]
    const feriadosEmpresa = (feriados.data ?? []) as FeriadoEmpresa[]
    for (const e of precisaEscala) {
      const dias = generateRange(todasRegras, todasExcecoes, startDate, endDate, e.id, feriadosEmpresa)
      diasTrabalhados.set(e.id, dias.filter((d) => d.tipo === 'trabalho').length)
    }
  }

  const resultado: VendedorComissao[] = []
  for (const emp of employees) {
    const l = porFuncionario.get(emp.id)
    const regra = regraPorFuncionario.get(emp.id) ?? regraPadrao
    if (!l && !regraPorFuncionario.has(emp.id)) continue // sem venda nenhuma e sem regra própria: não aparece na tabela

    const produtos_vendidos = l?.produtos ?? 0
    const taxa_servico = l?.servicos ?? 0
    const faturamento = produtos_vendidos + taxa_servico
    const lucro_liquido = faturamento - (l?.custoProdutos ?? 0)
    const dias_trabalhados = diasTrabalhados.get(emp.id) ?? 0

    let valor_comissao = 0
    if (regra?.ativo) {
      if (regra.tipo === 'valor_fixo_dia' && regra.valor_fixo) {
        valor_comissao = regra.valor_fixo * dias_trabalhados
      } else if (regra.tipo === 'percentual' && regra.base && regra.percentual) {
        const baseValor = { faturamento, receita_bruta: faturamento, lucro_liquido, produtos_vendidos, taxa_servico }[regra.base]
        valor_comissao = baseValor * (regra.percentual / 100)
      }
    }

    resultado.push({
      employee_id: emp.id,
      nome: emp.nome,
      produtos_vendidos,
      taxa_servico,
      faturamento,
      receita_bruta: faturamento,
      lucro_liquido,
      dias_trabalhados,
      regra: regra ?? null,
      valor_comissao,
    })
  }

  return resultado.sort((a, b) => a.nome.localeCompare(b.nome))
}
