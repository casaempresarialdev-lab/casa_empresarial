'use client'

import { useRouter } from 'next/navigation'
import type { PurchaseOrder } from '../queries'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { TABLE_HEAD_STYLE, TABLE_WRAPPER_CLASS, TH_CLASS, ROW_CLASS, ROW_STYLE } from '@/components/ui/table-styles'
import { SeloPedido, numPedido as rotuloPedido, nItens, podeCancelar, useAcoesPedido } from '../components/pc-ui'

// Página do pedido de compra (protótipo: "← Voltar para Pedidos de Compra", "#009 · Fornecedor",
// etapa, Editar e Cancelar, caixas Valor / Data / Solicitado por / Itens, cartões Itens do pedido
// e Observações). Mantém o Baixar PDF e o Marcar recebido que o sistema já tinha.

const NI = 'Não informado'

const STATUS_LABELS: Record<string, string> = {
  aguardando_aprovacao: 'Aguardando aprovação',
  aprovado: 'Aprovado',
  recusado: 'Recusado',
  recebido: 'Recebido',
  cancelado: 'Cancelado',
}

function formatBRL(val: number) {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatDate(d: string | null) {
  if (!d) return '—'
  const [y, m, day] = d.split('-')
  return `${day}/${m}/${y}`
}

function formatCnpj(cnpj: string | null | undefined) {
  if (!cnpj) return '—'
  const digits = cnpj.replace(/\D/g, '')
  if (digits.length === 14) {
    return digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
  }
  if (digits.length === 11) {
    return digits.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4')
  }
  return cnpj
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
  order: PurchaseOrder
  companyName: string
  companyCnpj: string
}

export function ViewPedidoCompra({ order, companyName, companyCnpj }: Props) {
  const router = useRouter()
  const { pedirCancelamento, marcarRecebido, reativar, processando, dialogo } = useAcoesPedido()
  const fornecedor = order.fornecedor?.nome ?? 'Sem fornecedor'
  const titulo = `${rotuloPedido(order.numero)} · ${fornecedor}`
  const ocupado = processando === order.id

  function handleDownloadPDF() {
    const win = window.open('', '_blank')
    if (!win) return

    const numPedido = `#${String(order.numero).padStart(3, '0')}`
    const fornNome = order.fornecedor?.nome ?? '—'
    const fornCnpj = formatCnpj(order.fornecedor?.cpf_cnpj)
    const fornTipo = order.fornecedor?.tipo === 'PJ' ? 'Razão Social' : 'Nome'

    const itensRows = order.itens.map(item => `
      <tr>
        <td>${item.nome}</td>
        <td style="text-align:center">${item.qtd}</td>
        <td style="text-align:right">${formatBRL(item.preco_unitario)}</td>
        <td style="text-align:right">${formatBRL(item.subtotal)}</td>
      </tr>`).join('')

    win.document.write(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>Pedido de Compra ${numPedido}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: Arial, sans-serif; font-size: 12px; color: #222; padding: 32px; max-width: 800px; margin: 0 auto; }
    h1 { font-size: 20px; font-weight: 700; margin-bottom: 2px; }
    h2 { font-size: 13px; font-weight: 600; color: #444; margin-bottom: 16px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; border-bottom: 2px solid #222; padding-bottom: 16px; }
    .company-block { }
    .company-name { font-size: 16px; font-weight: 700; }
    .company-cnpj { font-size: 11px; color: #555; margin-top: 2px; }
    .doc-title { text-align: right; }
    .doc-num { font-size: 22px; font-weight: 700; color: #1a3a6b; }
    .doc-status { display: inline-block; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: 600; background: #e8f4fd; color: #1a3a6b; margin-top: 4px; }
    .section { margin-bottom: 20px; }
    .section-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #888; border-bottom: 1px solid #ddd; padding-bottom: 4px; margin-bottom: 10px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 24px; }
    .field-label { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: #888; margin-bottom: 2px; }
    .field-value { font-size: 12px; color: #222; }
    table { width: 100%; border-collapse: collapse; }
    th { background: #f5f5f5; text-align: left; padding: 6px 8px; font-size: 11px; font-weight: 600; border-bottom: 1px solid #ddd; }
    th:not(:first-child) { text-align: right; }
    td { padding: 6px 8px; border-bottom: 1px solid #eee; font-size: 12px; }
    .total-row { font-weight: 700; font-size: 13px; border-top: 2px solid #222; }
    .total-row td { padding-top: 8px; border-bottom: none; }
    .footer { margin-top: 32px; padding-top: 12px; border-top: 1px solid #ddd; font-size: 10px; color: #aaa; text-align: center; }
    @media print {
      body { padding: 16px; }
      button { display: none; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="company-block">
      <div class="company-name">${companyName || 'Empresa'}</div>
      ${companyCnpj ? `<div class="company-cnpj">CNPJ: ${formatCnpj(companyCnpj)}</div>` : ''}
    </div>
    <div class="doc-title">
      <div style="font-size:11px;color:#888;font-weight:600;text-transform:uppercase;letter-spacing:.06em">Pedido de Compra</div>
      <div class="doc-num">${numPedido}</div>
      <div class="doc-status">${STATUS_LABELS[order.status]}</div>
    </div>
  </div>

  <div class="section">
    <div class="section-title">Fornecedor</div>
    <div class="grid">
      <div>
        <div class="field-label">${fornTipo}</div>
        <div class="field-value">${fornNome}</div>
      </div>
      <div>
        <div class="field-label">CNPJ / CPF</div>
        <div class="field-value">${fornCnpj}</div>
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
      <tbody>
        ${itensRows}
      </tbody>
      <tfoot>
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
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Pedidos de Compra</h1>
        <Breadcrumb current={`Pedido ${rotuloPedido(order.numero)}`} />
      </div>

      <button type="button" onClick={() => router.push('/operacional/pedidos-compra')} className="inline-flex items-center gap-1 text-sm mb-3 hover:underline" style={{ color: 'var(--color-text-secondary)' }}>
        <Icon name="chevron-left" size={14} /> Voltar para <b>Pedidos de Compra</b>
      </button>

      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h2 className="text-2xl font-extrabold break-words" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{titulo}</h2>
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Pedido de compra</p>
          <div className="flex flex-wrap gap-1.5 mt-2">
            <SeloPedido status={order.status} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={handleDownloadPDF}>Baixar PDF</Button>
          <Button type="button" variant="secondary" onClick={() => router.push(`/operacional/pedidos-compra/${order.id}/editar`)}>Editar</Button>
          {order.status === 'aprovado' && (
            <Button type="button" onClick={() => marcarRecebido(order)} loading={ocupado}>Marcar recebido</Button>
          )}
          {podeCancelar(order) && (
            <Button type="button" variant="danger" onClick={() => pedirCancelamento(order)} disabled={ocupado}>Cancelar</Button>
          )}
          {order.status === 'cancelado' && (
            <Button type="button" onClick={() => reativar(order)} loading={ocupado}>Reativar</Button>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {([
            ['Valor', formatBRL(order.valor_total)],
            ['Data', formatDate(order.data)],
            ['Solicitado por', order.solicitante?.name ?? '—'],
            ['Itens', nItens(order.itens.length)],
          ] as const).map(([k, v]) => (
            <div key={k} className="app-card p-4 text-center">
              <span className="block text-xs font-medium mb-1" style={{ color: 'var(--color-text-muted)' }}>{k}</span>
              <span className="text-xl font-bold break-words" style={{ color: 'var(--color-text-primary)' }}>{v}</span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card titulo="Fornecedor">
            <Linhas itens={[
              [order.fornecedor?.tipo === 'PJ' ? 'Razão social' : 'Nome', order.fornecedor?.nome],
              ['CPF ou CNPJ', order.fornecedor?.cpf_cnpj ? formatCnpj(order.fornecedor.cpf_cnpj) : null],
            ]} />
          </Card>
          <Card titulo="Dados do pedido">
            <Linhas itens={[
              ['Previsão de entrega', order.data_entrega ? formatDate(order.data_entrega) : null],
              ['Nota fiscal', order.numero_nota],
              ...(order.decidido_em
                ? [[order.status === 'recusado' ? 'Recusado por' : 'Aprovado por', `${order.decisor?.name ?? '—'} em ${formatDate(order.decidido_em.slice(0, 10))}`] as [string, React.ReactNode]]
                : []),
              ...(order.status === 'recusado' && order.motivo_recusa ? [['Motivo da recusa', order.motivo_recusa] as [string, React.ReactNode]] : []),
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
              <p className="text-right font-bold pt-3" style={{ color: 'var(--color-text-primary)' }}>Total: {formatBRL(order.valor_total)}</p>
            </div>
          )}
        </Card>

        <Card titulo="Observações">
          <p className="text-sm whitespace-pre-wrap" style={{ color: order.observacao ? 'var(--color-text-primary)' : 'var(--color-text-muted)' }}>{order.observacao || 'Nenhuma observação.'}</p>
        </Card>
      </div>

      {dialogo}
    </div>
  )
}
