'use client'

import { useRouter } from 'next/navigation'
import type { SaleOrder } from '../queries'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { TABLE_HEAD_STYLE, TABLE_WRAPPER_CLASS, TH_CLASS, ROW_CLASS, ROW_STYLE } from '@/components/ui/table-styles'
import { PROXIMA, SeloPedido, Selo, daOS, faltando, nItens, numPedido as rotuloPedido, podeCancelar, podeReativar, useAcoesPedido } from '../components/pv-ui'

// Página do pedido de venda (protótipo: "← Voltar para Pedidos de Venda", "#012 · Cliente", etapa,
// aviso de informações faltando, Editar e Cancelar/Reativar, caixas Valor / Data / Itens, cartões
// Venda, Itens do pedido, Ordem de serviço e Observações). Mantém o Baixar PDF e o avanço de etapa.

const NI = 'Não informado'

const STATUS_LABELS: Record<string, string> = {
  orcamento: 'Orçamento',
  confirmado: 'Confirmado',
  em_producao: 'Em Produção',
  enviado: 'Enviado',
  entregue: 'Entregue',
  recusado: 'Recusado',
  cancelado: 'Cancelado',
}

const FORMA_LABELS: Record<string, string> = {
  dinheiro: 'Dinheiro',
  pix: 'Pix',
  credito: 'Cartão de Crédito',
  debito: 'Cartão de Débito',
  boleto: 'Boleto',
  outro: 'Outro',
}

function formatBRL(val: number) {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatDate(d: string | null) {
  if (!d) return '—'
  const [y, m, day] = d.split('-')
  return `${day}/${m}/${y}`
}

function formatCpfCnpj(doc: string | null | undefined) {
  if (!doc) return '—'
  const digits = doc.replace(/\D/g, '')
  if (digits.length === 14) {
    return digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
  }
  if (digits.length === 11) {
    return digits.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4')
  }
  return doc
}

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

interface Props {
  order: SaleOrder
  companyName: string
  companyCnpj: string
}

export function ViewPedidoVenda({ order, companyName, companyCnpj }: Props) {
  const router = useRouter()
  const { avancar, recusar, pedirCancelamento, reativar, processando, dialogo } = useAcoesPedido()
  const subtotalItens = order.itens.reduce((sum, i) => sum + i.subtotal, 0)
  const falta = faltando(order)
  const proxima = PROXIMA[order.status]
  const daOrdem = daOS(order)
  const ocupado = processando === order.id
  const editar = () => router.push(`/operacional/pedidos-venda/${order.id}/editar`)

  function handleDownloadPDF() {
    const win = window.open('', '_blank')
    if (!win) return

    const numPedido = `#${String(order.numero).padStart(3, '0')}`
    const clienteNome = order.cliente?.nome ?? '—'
    const clienteDoc = formatCpfCnpj(order.cliente?.cpf_cnpj)
    const clienteTipo = order.cliente?.tipo === 'PJ' ? 'Razão Social' : 'Nome'
    const clienteDocLabel = order.cliente?.tipo === 'PJ' ? 'CNPJ' : 'CPF'

    const itensRows = order.itens.map(item => `
      <tr>
        <td>${item.nome}</td>
        <td style="text-align:center">${item.qtd}</td>
        <td style="text-align:right">${formatBRL(item.preco_unitario)}</td>
        <td style="text-align:right">${formatBRL(item.subtotal)}</td>
      </tr>`).join('')

    const descontoRow = order.desconto > 0
      ? `<tr><td colspan="3" style="text-align:right;color:#c0392b">Desconto</td><td style="text-align:right;color:#c0392b">-${formatBRL(order.desconto)}</td></tr>`
      : ''

    win.document.write(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>Pedido de Venda ${numPedido}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: Arial, sans-serif; font-size: 12px; color: #222; padding: 32px; max-width: 800px; margin: 0 auto; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; border-bottom: 2px solid #222; padding-bottom: 16px; }
    .company-name { font-size: 16px; font-weight: 700; }
    .company-cnpj { font-size: 11px; color: #555; margin-top: 2px; }
    .doc-title { text-align: right; }
    .doc-label { font-size: 11px; color: #888; font-weight: 600; text-transform: uppercase; letter-spacing: .06em; }
    .doc-num { font-size: 22px; font-weight: 700; color: #1a3a6b; }
    .doc-status { display: inline-block; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: 600; background: #e8f4fd; color: #1a3a6b; margin-top: 4px; }
    .section { margin-bottom: 20px; }
    .section-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: #888; border-bottom: 1px solid #ddd; padding-bottom: 4px; margin-bottom: 10px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 24px; }
    .field-label { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; color: #888; margin-bottom: 2px; }
    .field-value { font-size: 12px; color: #222; }
    table { width: 100%; border-collapse: collapse; }
    th { background: #f5f5f5; text-align: left; padding: 6px 8px; font-size: 11px; font-weight: 600; border-bottom: 1px solid #ddd; }
    td { padding: 6px 8px; border-bottom: 1px solid #eee; font-size: 12px; }
    .total-row { font-weight: 700; font-size: 13px; border-top: 2px solid #222; }
    .total-row td { padding-top: 8px; border-bottom: none; }
    .footer { margin-top: 32px; padding-top: 12px; border-top: 1px solid #ddd; font-size: 10px; color: #aaa; text-align: center; }
    @media print { body { padding: 16px; } button { display: none; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="company-name">${companyName || 'Empresa'}</div>
      ${companyCnpj ? `<div class="company-cnpj">CNPJ: ${formatCpfCnpj(companyCnpj)}</div>` : ''}
    </div>
    <div class="doc-title">
      <div class="doc-label">Pedido de Venda</div>
      <div class="doc-num">${numPedido}</div>
      <div class="doc-status">${STATUS_LABELS[order.status]}</div>
    </div>
  </div>

  <div class="section">
    <div class="section-title">Cliente</div>
    <div class="grid">
      <div>
        <div class="field-label">${clienteTipo}</div>
        <div class="field-value">${clienteNome}</div>
      </div>
      <div>
        <div class="field-label">${clienteDocLabel}</div>
        <div class="field-value">${clienteDoc}</div>
      </div>
    </div>
  </div>

  <div class="section">
    <div class="section-title">Dados do Pedido</div>
    <div class="grid">
      <div>
        <div class="field-label">Data do Pedido</div>
        <div class="field-value">${formatDate(order.data)}</div>
      </div>
      <div>
        <div class="field-label">Previsão de Entrega</div>
        <div class="field-value">${formatDate(order.data_entrega)}</div>
      </div>
      <div>
        <div class="field-label">Forma de Pagamento</div>
        <div class="field-value">${order.forma_pagamento ? (FORMA_LABELS[order.forma_pagamento] ?? order.forma_pagamento) : '—'}</div>
      </div>
      ${order.numero_nota ? `
      <div>
        <div class="field-label">Nº da Nota Fiscal</div>
        <div class="field-value">${order.numero_nota}</div>
      </div>` : ''}
      ${order.observacao ? `
      <div style="grid-column:1/-1">
        <div class="field-label">Observação</div>
        <div class="field-value">${order.observacao}</div>
      </div>` : ''}
    </div>
  </div>

  <div class="section">
    <div class="section-title">Itens do Pedido</div>
    <table>
      <thead>
        <tr>
          <th>Item</th>
          <th style="text-align:center">Qtd</th>
          <th style="text-align:right">Preço Unit.</th>
          <th style="text-align:right">Subtotal</th>
        </tr>
      </thead>
      <tbody>${itensRows}</tbody>
      <tfoot>
        ${descontoRow}
        <tr class="total-row">
          <td colspan="3" style="text-align:right">Total</td>
          <td style="text-align:right">${formatBRL(order.valor_total)}</td>
        </tr>
      </tfoot>
    </table>
  </div>

  <div class="footer">Documento gerado em ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div>
  <script>window.onload = function() { window.print(); }</script>
</body>
</html>`)
    win.document.close()
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-6">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Pedidos de Venda</h1>
        <Breadcrumb current={`Pedido ${rotuloPedido(order.numero)}`} />
      </div>

      <button type="button" onClick={() => router.push('/operacional/pedidos-venda')} className="inline-flex items-center gap-1 text-sm mb-3 hover:underline" style={{ color: 'var(--color-text-secondary)' }}>
        <Icon name="chevron-left" size={14} /> Voltar para <b>Pedidos de Venda</b>
      </button>

      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h2 className="text-2xl font-extrabold break-words" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>
            {rotuloPedido(order.numero)} · {order.cliente?.nome ?? 'Sem cliente'}
          </h2>
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Pedido de venda</p>
          <div className="flex flex-wrap gap-1.5 mt-2">
            <SeloPedido status={order.status} />
            {daOrdem && <Selo texto="Gerado por OS" fundo="#F3F4F6" cor="#4B5563" />}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={handleDownloadPDF}>Baixar PDF</Button>
          {!daOrdem && (
            <>
              <Button type="button" variant="secondary" onClick={editar}>Editar</Button>
              {podeCancelar(order) && <Button type="button" variant="danger" onClick={() => pedirCancelamento(order)} disabled={ocupado}>Cancelar</Button>}
              {podeReativar(order) && <Button type="button" onClick={() => reativar(order)} loading={ocupado}>Reativar</Button>}
            </>
          )}
        </div>
      </div>

      {!daOrdem && order.status === 'orcamento' && (
        <div className="app-card p-4 mb-4 flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => avancar(order)} loading={ocupado}>Cliente aprovou: virar venda</Button>
            <Button type="button" variant="secondary" onClick={() => recusar(order)} disabled={ocupado}>Cliente recusou</Button>
          </div>
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Orçamento não baixa estoque nem gera recebimento. Só depois que o cliente aprova ele vira venda.</p>
        </div>
      )}
      {!daOrdem && proxima && order.status !== 'orcamento' && (
        <div className="app-card p-4 mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
            {order.status === 'enviado' ? 'Ao marcar como entregue, o estoque baixa e o recebimento é lançado no Fluxo de Caixa.' : `Próxima etapa: ${proxima.rotulo.toLowerCase()}.`}
          </p>
          <Button type="button" onClick={() => avancar(order)} loading={ocupado}>{proxima.rotulo}</Button>
        </div>
      )}

      {falta.length > 0 && (
        <div role="status" className="mb-4 flex flex-wrap items-center gap-3 px-4 py-3 rounded-xl border" style={{ backgroundColor: '#FEF7E0', borderColor: '#FBBF24', color: '#92400e' }}>
          <p className="text-sm flex-1 min-w-[200px]"><b>Faltam informações neste pedido:</b> {falta.join(' e ')}. Edite o pedido para completar.</p>
          {!daOrdem && <Button type="button" variant="secondary" onClick={editar}>Editar pedido</Button>}
        </div>
      )}

      {daOrdem && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl" style={{ backgroundColor: 'var(--color-brand-light)' }}>
          <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>Gerado automaticamente pela Ordem de Serviço vinculada. A edição é feita por lá.</p>
          <button type="button" onClick={() => router.push(`/operacional/ordens-de-servico/${order.service_order_id}`)} className="text-sm font-semibold hover:underline shrink-0" style={{ color: 'var(--color-brand)' }}>
            Abrir ordem de serviço →
          </button>
        </div>
      )}

      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {([
            ['Valor', formatBRL(order.valor_total)],
            ['Data', formatDate(order.data)],
            ['Itens', nItens(order.itens.length)],
          ] as const).map(([k, v]) => (
            <div key={k} className="app-card p-4 text-center">
              <span className="block text-xs font-medium mb-1" style={{ color: 'var(--color-text-muted)' }}>{k}</span>
              <span className="text-xl font-bold break-words" style={{ color: 'var(--color-text-primary)' }}>{v}</span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card titulo="Venda">
            <Linhas itens={[
              ['Vendedor', order.vendedor?.nome],
              ['Forma de pagamento', order.forma_pagamento ? `${FORMA_LABELS[order.forma_pagamento] ?? order.forma_pagamento}${order.parcelas && order.parcelas > 1 ? ` · ${order.parcelas}x` : ''}` : null],
              ['Previsão de entrega', order.data_entrega ? formatDate(order.data_entrega) : null],
              ['Nota fiscal', order.numero_nota],
            ]} />
          </Card>
          <Card titulo="Cliente">
            <Linhas itens={[
              [order.cliente?.tipo === 'PJ' ? 'Razão social' : 'Nome', order.cliente?.nome],
              [order.cliente?.tipo === 'PJ' ? 'CNPJ' : 'CPF', order.cliente?.cpf_cnpj ? formatCpfCnpj(order.cliente.cpf_cnpj) : null],
            ]} />
          </Card>
        </div>

        <Card titulo="Itens do pedido">
          {order.itens.length === 0 ? (
            <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm" style={{ borderColor: 'var(--color-card-border)', color: 'var(--color-text-muted)' }}>Nenhum item.</p>
          ) : (
            <div className={TABLE_WRAPPER_CLASS}>
              <table className="w-full text-sm">
                <thead style={TABLE_HEAD_STYLE}>
                  <tr>
                    <th className={TH_CLASS}>Item</th>
                    <th className={`${TH_CLASS} text-right`}>Qtd.</th>
                    <th className={`${TH_CLASS} text-right`}>Unitário</th>
                    <th className={`${TH_CLASS} text-right`}>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {order.itens.map((item, idx) => (
                    <tr key={idx} className={ROW_CLASS} style={ROW_STYLE}>
                      <td className="px-[14px] py-3 font-medium" style={{ color: 'var(--color-text-primary)' }}>{item.nome}</td>
                      <td className="px-[14px] py-3 text-right tabular-nums">{item.qtd}</td>
                      <td className="px-[14px] py-3 text-right tabular-nums">{formatBRL(item.preco_unitario)}</td>
                      <td className="px-[14px] py-3 text-right tabular-nums font-semibold">{formatBRL(item.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <dl className="ml-auto w-full max-w-xs text-sm space-y-1 pt-3">
                <div className="flex justify-between" style={{ color: 'var(--color-text-secondary)' }}><dt>Subtotal</dt><dd className="tabular-nums">{formatBRL(subtotalItens)}</dd></div>
                {order.desconto > 0 && <div className="flex justify-between" style={{ color: '#B91C1C' }}><dt>Desconto</dt><dd className="tabular-nums">−{formatBRL(order.desconto)}</dd></div>}
                {!!order.frete && order.frete > 0 && <div className="flex justify-between" style={{ color: 'var(--color-text-secondary)' }}><dt>Frete</dt><dd className="tabular-nums">+{formatBRL(order.frete)}</dd></div>}
                <div className="flex justify-between font-bold pt-1" style={{ color: 'var(--color-text-primary)' }}><dt>Total</dt><dd className="tabular-nums">{formatBRL(order.valor_total)}</dd></div>
              </dl>
            </div>
          )}
        </Card>

        {daOrdem && (
          <Card titulo="Ordem de serviço">
            <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
              Este pedido foi gerado pela ordem de serviço.{' '}
              <button type="button" onClick={() => router.push(`/operacional/ordens-de-servico/${order.service_order_id}`)} className="font-semibold hover:underline" style={{ color: 'var(--color-brand)' }}>Abrir ordem</button>
            </p>
          </Card>
        )}

        <Card titulo="Observações">
          <p className="text-sm whitespace-pre-wrap" style={{ color: order.observacao ? 'var(--color-text-primary)' : 'var(--color-text-muted)' }}>{order.observacao || 'Sem observações.'}</p>
        </Card>
      </div>

      {dialogo}
    </div>
  )
}
