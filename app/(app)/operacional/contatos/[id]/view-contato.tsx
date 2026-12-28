'use client'

import { useRouter } from 'next/navigation'
import type { Contact, Endereco, PedidoDoContato } from '../queries'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { TABLE_HEAD_STYLE, TABLE_WRAPPER_CLASS, TH_CLASS, ROW_CLASS, ROW_STYLE } from '@/components/ui/table-styles'
import { PAPEL_SELO, SeloContato, docMask } from '../components/contato-ui'

// Página do contato (protótipo: "← Voltar para Contatos", foto, nome, papel, botão Editar,
// números do topo, cards Contato, Endereço, Pagamento e Observações, e o histórico).

function formatDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

function formatBRL(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

// Mesma paleta usada em pedidos-compra-client.tsx / pedidos-venda-client.tsx
const STATUS_COMPRA: Record<string, { texto: string; fundo: string; cor: string }> = {
  aguardando_aprovacao: { texto: 'Aguardando aprovação', fundo: '#FEF3C7', cor: '#B45309' },
  aprovado: { texto: 'Aprovado', fundo: '#DBEAFE', cor: '#1D4ED8' },
  recusado: { texto: 'Recusado', fundo: '#FEE2E2', cor: '#B91C1C' },
  recebido: { texto: 'Recebido', fundo: '#DCFCE7', cor: '#15803D' },
  cancelado: { texto: 'Cancelado', fundo: '#F3F4F6', cor: '#6B7280' },
}
const STATUS_VENDA: Record<string, { texto: string; fundo: string; cor: string }> = {
  orcamento: { texto: 'Orçamento', fundo: '#F3F4F6', cor: '#6B7280' },
  confirmado: { texto: 'Confirmado', fundo: '#DBEAFE', cor: '#1D4ED8' },
  em_producao: { texto: 'Em Produção', fundo: '#FEF3C7', cor: '#B45309' },
  enviado: { texto: 'Enviado', fundo: '#F3E8FF', cor: '#7E22CE' },
  entregue: { texto: 'Entregue', fundo: '#DCFCE7', cor: '#15803D' },
  recusado: { texto: 'Recusado', fundo: '#FEE2E2', cor: '#B91C1C' },
  cancelado: { texto: 'Cancelado', fundo: '#FEE2E2', cor: '#B91C1C' },
}
// Pedidos que não contam no total movimentado
const FORA_DO_TOTAL = new Set(['cancelado', 'recusado', 'orcamento'])

const NI = 'Não informado'

function Card({ titulo, children, className = '' }: { titulo: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`app-card p-5 ${className}`}>
      <h2 className="font-bold mb-3" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{titulo}</h2>
      {children}
    </section>
  )
}

function Linhas({ itens }: { itens: [string, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[minmax(110px,170px)_1fr] gap-x-4 gap-y-2 text-sm">
      {itens.map(([k, v]) => (
        <div key={k} className="contents">
          <dt style={{ color: 'var(--color-text-muted)' }}>{k}</dt>
          <dd className="break-words min-w-0" style={{ color: 'var(--color-text-primary)' }}>{v || NI}</dd>
        </div>
      ))}
    </dl>
  )
}

function linhasEndereco(e: Endereco | null): [string, React.ReactNode][] {
  return [
    ['Rua ou avenida', e?.logradouro],
    ['Número', e?.numero],
    ['Complemento', e?.complemento],
    ['Bairro', e?.bairro],
    ['Cidade', e?.cidade],
    ['UF', e?.uf],
    ['CEP', e?.cep],
    ['Código IBGE', e?.codigo_ibge],
  ]
}

// Produtos que já apareceram em algum pedido deste contato — calculado a partir do histórico,
// sem precisar de nenhum cadastro manual de "quais produtos esse contato trabalha"
function produtosRelacionados(pedidosCompra: PedidoDoContato[], pedidosVenda: PedidoDoContato[]) {
  const mapa = new Map<string, { nome: string; vezes: number }>()
  for (const pedido of [...pedidosCompra, ...pedidosVenda]) {
    for (const item of pedido.itens ?? []) {
      const key = item.product_id ?? item.nome
      const atual = mapa.get(key)
      if (atual) atual.vezes += 1
      else mapa.set(key, { nome: item.nome, vezes: 1 })
    }
  }
  return [...mapa.values()].sort((a, b) => b.vezes - a.vezes)
}

interface Props {
  contact: Contact
  pedidosCompra: PedidoDoContato[]
  pedidosVenda: PedidoDoContato[]
}

export function ViewContato({ contact: c, pedidosCompra, pedidosVenda }: Props) {
  const router = useRouter()

  const produtos = produtosRelacionados(pedidosCompra, pedidosVenda)
  const historico = [
    ...pedidosCompra.map((p) => ({ ...p, origem: 'compra' as const })),
    ...pedidosVenda.map((p) => ({ ...p, origem: 'venda' as const })),
  ].sort((a, b) => b.data.localeCompare(a.data))
  const total = historico.filter((p) => !FORA_DO_TOTAL.has(p.status)).reduce((s, p) => s + (Number(p.valor_total) || 0), 0)

  const subtitulo = [c.nome_fantasia, c.tipo === 'PF' ? 'Pessoa física' : 'Pessoa jurídica'].filter(Boolean).join(' · ')
  const db = c.dados_bancarios
  const tipoConta = db?.tipo_conta === 'corrente' ? 'Conta corrente' : db?.tipo_conta === 'poupanca' ? 'Conta poupança' : null

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-6">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Contatos</h1>
        <Breadcrumb current={c.nome} />
      </div>

      <button type="button" onClick={() => router.push('/operacional/contatos')} className="inline-flex items-center gap-1 text-sm mb-3 hover:underline" style={{ color: 'var(--color-text-secondary)' }}>
        <Icon name="chevron-left" size={14} /> Voltar para <b>Contatos</b>
      </button>

      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          {c.foto_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.foto_url} alt="" className="w-14 h-14 rounded-full object-cover shrink-0 border" style={{ borderColor: 'var(--color-bg-surface)' }} />
          ) : (
            <span className="w-14 h-14 rounded-full flex items-center justify-center shrink-0 text-xl font-bold" style={{ backgroundColor: 'var(--color-brand-light)', color: 'var(--color-brand)' }} aria-hidden="true">
              {(c.nome.trim()[0] ?? '?').toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <h2 className="text-2xl font-extrabold break-words" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{c.nome}</h2>
            <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>{subtitulo}</p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              <SeloContato {...PAPEL_SELO[c.papel]} />
            </div>
          </div>
        </div>
        <Button type="button" variant="secondary" onClick={() => router.push(`/operacional/contatos/${c.id}/editar`)}>Editar</Button>
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          {([['Total movimentado', formatBRL(total)], [c.tipo === 'PF' ? 'CPF' : 'CNPJ', docMask(c.cpf_cnpj, c.tipo) ?? '—']] as const).map(([k, v]) => (
            <div key={k} className="app-card p-4 text-center">
              <span className="block text-xs font-medium mb-1" style={{ color: 'var(--color-text-muted)' }}>{k}</span>
              <span className="text-xl font-bold break-words" style={{ color: 'var(--color-text-primary)' }}>{v}</span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card titulo="Contato">
            <Linhas itens={[
              ['E-mail', c.email],
              ['E-mail para notas', c.email_notas],
              ['Telefone', c.telefone],
              ['WhatsApp', c.whatsapp],
              ['Site ou Instagram', c.site],
              ...(c.tipo === 'PJ' ? [['Pessoa de contato', c.pessoa_contato], ['Cargo', c.cargo_contato]] as [string, React.ReactNode][] : []),
              [c.tipo === 'PF' ? 'Nascimento' : 'Abertura', c.data_nascimento_abertura ? formatDate(c.data_nascimento_abertura) : null],
            ]} />
          </Card>

          <Card titulo="Endereço">
            <Linhas itens={linhasEndereco(c.endereco)} />
            {c.endereco_entrega && (
              <>
                <p className="text-sm font-semibold mt-4 mb-2" style={{ color: 'var(--color-text-primary)' }}>Endereço de entrega</p>
                <Linhas itens={linhasEndereco(c.endereco_entrega)} />
              </>
            )}
          </Card>

          <Card titulo="Pagamento">
            <Linhas itens={[
              ['Chave PIX', c.pix],
              ['Banco', db?.banco],
              ['Agência', db?.agencia],
              ['Conta', db?.conta],
              ['Tipo de conta', tipoConta],
            ]} />
          </Card>

          <Card titulo="Observações">
            <Linhas itens={[
              ['Etiquetas', c.tags?.length ? c.tags.join(', ') : null],
              ['Como conheceu', c.como_conheceu],
              ['Comunicação', c.lgpd_autorizado ? 'Autorizou e-mail e WhatsApp' : 'Sem autorização registrada'],
              ['Observações internas', c.observacao ? <span className="whitespace-pre-line">{c.observacao}</span> : null],
            ]} />
          </Card>
        </div>

        <Card titulo="Produtos relacionados">
          {produtos.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Nenhum produto ainda. Aparece aqui quando este contato entrar em um pedido de compra ou de venda.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {produtos.map((p) => (
                <span key={p.nome} className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium" style={{ backgroundColor: 'var(--color-bg-surface)', color: 'var(--color-text-secondary)' }}>
                  {p.nome}{p.vezes > 1 ? ` · ${p.vezes}x` : ''}
                </span>
              ))}
            </div>
          )}
        </Card>

        <Card titulo="Histórico de compras e vendas">
          {historico.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Sem movimentações ainda.</p>
          ) : (
            <div className={TABLE_WRAPPER_CLASS}>
              <table className="w-full text-sm">
                <thead style={TABLE_HEAD_STYLE}>
                  <tr>
                    <th className={TH_CLASS}>Data</th>
                    <th className={TH_CLASS}>Descrição</th>
                    <th className={`${TH_CLASS} text-right`}>Valor</th>
                    <th className={TH_CLASS}>Situação</th>
                    <th className={TH_CLASS}><span className="sr-only">Abrir</span></th>
                  </tr>
                </thead>
                <tbody>
                  {historico.map((p) => {
                    const selo = p.origem === 'compra' ? STATUS_COMPRA[p.status] : STATUS_VENDA[p.status]
                    const href = p.origem === 'compra' ? `/operacional/pedidos-compra/${p.id}` : `/operacional/pedidos-venda/${p.id}`
                    return (
                      <tr key={`${p.origem}-${p.id}`} className={`${ROW_CLASS} cursor-pointer`} style={ROW_STYLE} onClick={() => router.push(href)}>
                        <td className="px-4 py-3 whitespace-nowrap">{formatDate(p.data)}</td>
                        <td className="px-4 py-3">{p.origem === 'compra' ? 'Pedido de compra' : 'Pedido de venda'} #{String(p.numero).padStart(3, '0')}</td>
                        <td className="px-4 py-3 text-right whitespace-nowrap font-semibold tabular-nums">{formatBRL(Number(p.valor_total) || 0)}</td>
                        <td className="px-4 py-3">{selo ? <SeloContato {...selo} /> : p.status}</td>
                        <td className="px-2 py-3 text-right" style={{ color: 'var(--color-text-muted)' }}><Icon name="chevron-right" size={16} /></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
