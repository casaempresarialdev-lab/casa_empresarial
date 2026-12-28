'use client'

import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import type { Product } from '../queries'
import { SeloInativo, brl, useSituacaoProduto } from './produto-ui'

// Página do produto ou serviço (protótipo: "← Voltar para Produtos e Serviços", foto, nome,
// "Produto · categoria · SKU", Editar e Cancelar/Reativar, números do topo e cartões).

const NI = 'Não informado'

function Card({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="app-card p-5">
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
          <dd className="break-words min-w-0" style={{ color: 'var(--color-text-primary)' }}>{v === null || v === undefined || v === '' ? NI : v}</dd>
        </div>
      ))}
    </dl>
  )
}

const TIPO_FISCAL: Record<string, string> = { mercadoria: 'Mercadoria', servico: 'Serviço', materia_prima: 'Matéria-prima', produto_acabado: 'Produto acabado' }
const ORIGEM: Record<string, string> = { nacional: 'Nacional', importado: 'Importado' }
const num = (v: number | null, un: string) => (v === null ? null : `${String(v).replace('.', ',')} ${un}`)
const dataBr = (iso: string | null) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : null)

export function ProdutoPage({ product: p, fornecedor, vindoDoEstoque }: { product: Product; fornecedor: string | null; vindoDoEstoque: boolean }) {
  const router = useRouter()
  const { pedirCancelamento, reativar, processando, dialogo } = useSituacaoProduto()
  const ehProduto = p.tipo === 'produto'
  const voltar = vindoDoEstoque ? { href: '/operacional/estoque', label: 'Estoque' } : { href: '/operacional/produtos', label: 'Produtos e Serviços' }
  const margem = p.margem === null ? '—' : `${String(p.margem).replace('.', ',')}%`

  const subtitulo = [ehProduto ? 'Produto' : 'Serviço', p.categoria, p.sku && `SKU ${p.sku}`].filter(Boolean).join(' · ')

  // Aberta pelo Estoque (protótipo dP com est=1): só saldo, custo, valor em estoque e o cartão Limites e local
  const numeros: [string, string][] = vindoDoEstoque
    ? [
        ['Saldo', `${p.estoque_atual} ${p.unidade_medida}`],
        ['Custo unitário', brl(p.preco_custo ?? 0)],
        ['Valor em estoque', brl((p.preco_custo ?? 0) * p.estoque_atual)],
      ]
    : ehProduto
    ? [
        ['Estoque atual', p.controle_estoque ? `${p.estoque_atual} ${p.unidade_medida}` : 'Não controlado'],
        ['Preço de venda', brl(p.preco_venda)],
        ['Margem', margem],
        ['Fornecedor principal', fornecedor ?? 'Sem fornecedor'],
      ]
    : [['Preço padrão', brl(p.preco_venda)], ['Margem', margem]]

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-6">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>{vindoDoEstoque ? 'Estoque' : 'Produtos e Serviços'}</h1>
        <Breadcrumb current={p.nome} />
      </div>

      <button type="button" onClick={() => router.push(voltar.href)} className="inline-flex items-center gap-1 text-sm mb-3 hover:underline" style={{ color: 'var(--color-text-secondary)' }}>
        <Icon name="chevron-left" size={14} /> Voltar para <b>{voltar.label}</b>
      </button>

      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          {p.foto_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.foto_url} alt="" className="w-14 h-14 rounded-xl object-cover shrink-0 border" style={{ borderColor: 'var(--color-bg-surface)' }} />
          ) : (
            <span className="w-14 h-14 rounded-xl flex items-center justify-center shrink-0 text-xl font-bold" style={{ backgroundColor: 'var(--color-brand-light)', color: 'var(--color-brand)' }} aria-hidden="true">
              {(p.nome.trim()[0] ?? '?').toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <h2 className="text-2xl font-extrabold break-words" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{p.nome}</h2>
            <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>{subtitulo}</p>
            {!p.ativo && <div className="flex flex-wrap gap-1.5 mt-2"><SeloInativo /></div>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={() => router.push(`/operacional/produtos/${p.id}/editar`)}>Editar</Button>
          {p.ativo
            ? <Button type="button" variant="secondary" onClick={() => pedirCancelamento(p)} disabled={processando === p.id}>Cancelar</Button>
            : <Button type="button" variant="secondary" onClick={() => reativar(p)} loading={processando === p.id}>Reativar</Button>}
        </div>
      </div>

      <div className="space-y-4">
        <div className={`grid grid-cols-2 ${numeros.length === 3 ? 'lg:grid-cols-3' : numeros.length > 3 ? 'lg:grid-cols-4' : ''} gap-4`}>
          {numeros.map(([k, v]) => (
            <div key={k} className="app-card p-4 text-center">
              <span className="block text-xs font-medium mb-1" style={{ color: 'var(--color-text-muted)' }}>{k}</span>
              <span className="text-xl font-bold break-words" style={{ color: 'var(--color-text-primary)' }}>{v}</span>
            </div>
          ))}
        </div>

        {vindoDoEstoque ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card titulo="Limites e local">
              <Linhas itens={[
                ['Estoque mínimo', `${p.estoque_minimo} ${p.unidade_medida}`],
                ['Local no estoque', p.local_estoque],
                ['Validade', dataBr(p.validade) ?? 'Não controlada'],
                ['Prazo de reposição', p.prazo_reposicao_dias !== null ? `${p.prazo_reposicao_dias} dias` : null],
              ]} />
            </Card>
          </div>
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {ehProduto ? (
            <>
              <Card titulo="Identificação">
                <Linhas itens={[
                  ['Descrição', p.descricao ? <span className="whitespace-pre-line">{p.descricao}</span> : null],
                  ['Marca', p.marca],
                  ['Código de barras', p.codigo_barras],
                  ['Unidade', p.unidade_medida],
                ]} />
              </Card>
              <Card titulo="Preços">
                <Linhas itens={[
                  ['Preço de custo', brl(p.preco_custo)],
                  ['Preço promocional', p.preco_promocional ? brl(p.preco_promocional) : 'Sem promoção'],
                ]} />
              </Card>
              <Card titulo="Estoque e validade">
                <Linhas itens={[
                  ['Controle de estoque', p.controle_estoque ? 'Controlado' : 'Não controlado'],
                  ...(p.controle_estoque ? [
                    ['Estoque mínimo', String(p.estoque_minimo)],
                    ['Local no estoque', p.local_estoque],
                    ['Prazo de reposição', p.prazo_reposicao_dias !== null ? `${p.prazo_reposicao_dias} dias` : null],
                  ] as [string, React.ReactNode][] : []),
                  ['Validade', dataBr(p.validade) ?? 'Não controlada'],
                ]} />
              </Card>
              <Card titulo="Peso e medidas">
                <Linhas itens={[
                  ['Peso', num(p.peso_kg, 'kg')],
                  ['Altura', num(p.altura_cm, 'cm')],
                  ['Largura', num(p.largura_cm, 'cm')],
                  ['Profundidade', num(p.profundidade_cm, 'cm')],
                ]} />
              </Card>
            </>
          ) : (
            <Card titulo="Serviço">
              <Linhas itens={[
                ['Descrição', p.descricao ? <span className="whitespace-pre-line">{p.descricao}</span> : null],
                ['Categoria', p.categoria],
                ['Marca', p.marca],
                ['Preço de custo', brl(p.preco_custo)],
                ['Preço promocional', p.preco_promocional ? brl(p.preco_promocional) : 'Sem promoção'],
              ]} />
            </Card>
          )}
          <Card titulo="Dados fiscais">
            <Linhas itens={[
              ['Tipo fiscal', p.tipo_fiscal ? TIPO_FISCAL[p.tipo_fiscal] : null],
              ['Origem', p.origem ? ORIGEM[p.origem] : null],
              ['NCM', p.ncm],
              ['CEST', p.cest],
              ['CFOP', p.cfop],
              ['CSOSN', p.csosn],
            ]} />
          </Card>
        </div>
        )}
      </div>

      {dialogo}
    </div>
  )
}
