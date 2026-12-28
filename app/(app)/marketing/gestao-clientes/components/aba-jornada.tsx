'use client'

import { origemTexto } from '@/lib/crm/types'
import {
  brl, pedidoTxt, plural, SITUACOES, STATUS_COMPRA, STATUS_VENDA_LABEL,
  type LeadGc, type OcorrenciaGc, type VendaGc,
} from '@/lib/marketing/gestao-clientes'
import { Ajuda, Lista } from './gc-ui'

// Aba Jornada do cliente (protótipo): 4 etapas geradas com os leads do CRM, as vendas e os recebimentos.
// Nada é digitado aqui.

const EM_ANDAMENTO = ['em_contato', 'reuniao_marcada', 'proposta_enviada']
const ETAPA_TXT: Record<string, string> = { em_contato: 'Em contato', reuniao_marcada: 'Reunião marcada', proposta_enviada: 'Proposta enviada' }

function Bloco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>{titulo}</p>
      {children}
    </div>
  )
}

export function AbaJornada({ leads, vendas, ocorrencias }: { leads: LeadGc[]; vendas: VendaGc[]; ocorrencias: OcorrenciaGc[] }) {
  const orig = (l: LeadGc) => origemTexto(l.origem, l.origem_outro)
  const novos = leads.filter((l) => l.etapa === 'novo')
  const emAndamento = leads.filter((l) => EM_ANDAMENTO.includes(l.etapa))
  const orcamentos = vendas.filter((v) => v.status === 'orcamento')
  const compras = vendas.filter((v) => (STATUS_COMPRA as readonly string[]).includes(v.status))
  const canais = new Map<string, number>()
  leads.forEach((l) => canais.set(orig(l), (canais.get(orig(l)) ?? 0) + 1))
  const venda = (v: VendaGc) => `${pedidoTxt(v.numero)} · ${v.cliente} · ${brl(v.valor)}`

  const etapas: { nome: string; resumo: string; corpo: React.ReactNode }[] = [
    {
      nome: 'Descoberta',
      resumo: `${novos.length} ${novos.length === 1 ? 'lead novo' : 'leads novos'}`,
      corpo: <>
        <Bloco titulo="Quem chegou"><Lista itens={novos.map((l) => `${l.nome} · ${orig(l)}`)} /></Bloco>
        <Bloco titulo="O que procuram"><Lista itens={novos.map((l) => l.interesse || '—')} /></Bloco>
        <Bloco titulo="Canais dos leads"><Lista itens={[...canais].map(([k, n]) => `${k}: ${n}`)} /></Bloco>
      </>,
    },
    {
      nome: 'Consideração',
      resumo: `${emAndamento.length + orcamentos.length} em negociação`,
      corpo: <>
        <Bloco titulo="Leads em andamento"><Lista itens={emAndamento.map((l) => `${l.nome} · ${ETAPA_TXT[l.etapa]}`)} /></Bloco>
        <Bloco titulo="Orçamentos de venda"><Lista itens={orcamentos.map(venda)} /></Bloco>
      </>,
    },
    {
      nome: 'Compra',
      resumo: `${plural(compras.length, 'venda', 'vendas')} · ${brl(compras.reduce((s, v) => s + v.valor, 0))}`,
      corpo: <Bloco titulo="Vendas confirmadas ou pagas"><Lista itens={compras.map((v) => `${venda(v)} · ${STATUS_VENDA_LABEL[v.status]}`)} /></Bloco>,
    },
    {
      nome: 'Pós-compra',
      resumo: `${plural(ocorrencias.length, 'ocorrência', 'ocorrências')} com clientes`,
      corpo: <>
        <Bloco titulo="Situação do recebimento"><Lista itens={SITUACOES.map((s) => `${s}: ${ocorrencias.filter((o) => o.situacao === s).length}`)} /></Bloco>
        <Bloco titulo="Em atraso"><Lista itens={ocorrencias.filter((o) => o.situacao === 'Em atraso').map((o) => `${o.cliente} · ${o.descricao} · ${brl(o.valor)}`)} /></Bloco>
      </>,
    },
  ]

  return (
    <div>
      <Ajuda>Gerada automaticamente com os leads do CRM, as vendas e o histórico dos clientes. Para mudar algo, altere no próprio cadastro.</Ajuda>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {etapas.map((e) => (
          <section key={e.nome} aria-label={`Etapa ${e.nome}`} className="rounded-xl p-4 flex flex-col gap-3" style={{ backgroundColor: 'color-mix(in srgb, var(--color-brand) 10%, transparent)' }}>
            <div>
              <h3 className="font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{e.nome}</h3>
              <p className="text-sm font-semibold" style={{ color: 'var(--color-text-secondary)' }}>{e.resumo}</p>
            </div>
            {e.corpo}
          </section>
        ))}
      </div>
    </div>
  )
}
