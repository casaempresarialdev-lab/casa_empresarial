'use client'

import { origemTexto } from '@/lib/crm/types'
import { brl, plural, STATUS_COMPRA, type ClienteGc, type LeadGc, type OcorrenciaGc, type VendaGc } from '@/lib/marketing/gestao-clientes'
import { Ajuda, Lista } from './gc-ui'

// Aba Matriz SWOT (protótipo): Forças e Fraquezas saem dos dados do sistema. Oportunidades e Ameaças
// vêm dos planos do Planejamento Estratégico (campo Objetivo), que é o item 4 do PDF e ainda não existe:
// até lá, ficam em branco, como no protótipo sem planos.

const EM_ANDAMENTO = ['em_contato', 'reuniao_marcada', 'proposta_enviada']

export function AbaSwot({ leads, clientes, vendas, ocorrencias, temContatoPv }: {
  leads: LeadGc[]; clientes: ClienteGc[]; vendas: VendaGc[]; ocorrencias: OcorrenciaGc[]; temContatoPv: boolean
}) {
  const compras = vendas.filter((v) => (STATUS_COMPRA as readonly string[]).includes(v.status))
  const emAndamento = leads.filter((l) => EM_ANDAMENTO.includes(l.etapa))
  const naoConf = leads.filter((l) => l.etapa === 'nao_confirmado')
  const canceladas = vendas.filter((v) => v.status === 'cancelado')
  const atraso = ocorrencias.filter((o) => o.situacao === 'Em atraso')
  const canais = new Set(leads.map((l) => origemTexto(l.origem, l.origem_outro))).size

  const forcas = [
    `${plural(clientes.length, 'cliente cadastrado', 'clientes cadastrados')}`,
    `${plural(compras.length, 'venda confirmada ou paga', 'vendas confirmadas ou pagas')}, somando ${brl(compras.reduce((s, v) => s + v.valor, 0))}`,
    `${plural(emAndamento.length, 'lead em andamento', 'leads em andamento')} no CRM`,
    `Leads chegando por ${canais} ${canais === 1 ? 'canal' : 'canais diferentes'}`,
  ]
  const fraquezas = [
    ...(atraso.length ? [`${plural(atraso.length, 'ocorrência em atraso', 'ocorrências em atraso')}, somando ${brl(atraso.reduce((s, o) => s + o.valor, 0))} (${[...new Set(atraso.map((o) => o.cliente))].join(', ')})`] : []),
    ...(naoConf.length ? [`${plural(naoConf.length, 'lead não confirmado', 'leads não confirmados')} (${naoConf.map((l) => l.nome).join(', ')})`] : []),
    ...(canceladas.length ? [`${plural(canceladas.length, 'venda cancelada', 'vendas canceladas')} sem o motivo registrado`] : []),
    'O sistema não guarda o que o cliente achou (elogio, reclamação ou nota)',
    // Só enquanto a empresa não registrou nenhum contato de pós-venda (decisão do José, 27/12/2026)
    ...(temContatoPv ? [] : ['Nenhum contato de pós-venda registrado ainda (agradecimento, pedido de avaliação, oferta de recompra)']),
  ]

  const quadros: [string, string, string[] | null][] = [
    ['Forças', 'Interno · ajuda', forcas],
    ['Fraquezas', 'Interno · atrapalha', fraquezas],
    ['Oportunidades', 'Externo · ajuda', null],
    ['Ameaças', 'Externo · atrapalha', null],
  ]

  return (
    <div>
      <Ajuda>
        Forças e fraquezas são geradas automaticamente com os dados do sistema; o que o sistema ainda não guarda aparece em Fraquezas.
        Os planos do Planejamento Estratégico entram no quadro do mesmo nome do campo Objetivo (os cancelados não aparecem).
        Sem plano, Oportunidades e Ameaças ficam em branco.
      </Ajuda>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {quadros.map(([nome, sub, itens]) => (
          <section key={nome} className="app-card p-5">
            <h2 className="text-lg font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{nome}</h2>
            <p className="text-sm mb-2" style={{ color: 'var(--color-text-muted)' }}>{sub}</p>
            {itens ? <Lista itens={itens} /> : <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Em branco por enquanto.</p>}
          </section>
        ))}
      </div>
    </div>
  )
}
