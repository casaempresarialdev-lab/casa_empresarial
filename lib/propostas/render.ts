import type { PropostaBloco, PropostaContexto } from './types'

// Mesmo visual do PDF de proposta da Ordem de Serviço (ficha-ordem-servico.tsx), generalizado
// pra blocos configuráveis.
const ESTILO = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: Arial, sans-serif; font-size: 12px; color: #222; padding: 32px; max-width: 800px; margin: 0 auto; }
  .logo { max-height: 56px; max-width: 220px; object-fit: contain; margin-bottom: 16px; }
  .titulo { font-size: 20px; font-weight: 700; color: #1a3a6b; margin-bottom: 16px; }
  .data { font-size: 11px; color: #888; margin-bottom: 16px; }
  .section { margin-bottom: 20px; }
  .section-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: #888; border-bottom: 1px solid #ddd; padding-bottom: 4px; margin-bottom: 10px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 24px; }
  .field-label { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; color: #888; margin-bottom: 2px; }
  .field-value { font-size: 12px; color: #222; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
  th { background: #f5f5f5; text-align: left; padding: 6px 8px; font-size: 11px; font-weight: 600; border-bottom: 1px solid #ddd; }
  td { padding: 6px 8px; border-bottom: 1px solid #eee; font-size: 12px; }
  .total-row { font-weight: 700; font-size: 13px; border-top: 2px solid #222; }
  .total-row td { padding-top: 8px; border-bottom: none; }
  .texto { margin-bottom: 16px; line-height: 1.5; }
  .texto ul, .texto ol { margin-left: 20px; }
  .imagem { max-width: 100%; margin-bottom: 16px; display: block; }
  .linha { border: none; border-top: 1px solid #ddd; margin: 20px 0; }
  .assinaturas { margin-top: 48px; display: grid; grid-template-columns: 1fr 1fr; gap: 32px; }
  .linha-assinatura { border-top: 1px solid #222; padding-top: 6px; text-align: center; font-size: 11px; color: #555; }
  @media print { body { padding: 16px; } }
`

function formatBRL(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
function formatDataFixa(d?: string) {
  if (!d) return ''
  const [y, m, dia] = d.split('-')
  return `${dia}/${m}/${y}`
}

function renderBloco(bloco: PropostaBloco, ctx: PropostaContexto): string {
  switch (bloco.tipo) {
    case 'logo':
      return ctx.empresa.logo_url ? `<img class="logo" src="${ctx.empresa.logo_url}" alt="${ctx.empresa.nome}">` : ''
    case 'titulo':
      return `<div class="titulo">${bloco.texto ?? ''}</div>`
    case 'data': {
      const texto = bloco.data_modo === 'fixa'
        ? formatDataFixa(bloco.data_fixa)
        : new Date().toLocaleDateString('pt-BR')
      return `<div class="data">${texto}</div>`
    }
    case 'dados_empresa':
      return `
        <div class="section">
          <div class="section-title">Empresa</div>
          <div class="grid">
            <div><div class="field-label">Nome</div><div class="field-value">${ctx.empresa.nome}</div></div>
            <div><div class="field-label">CNPJ</div><div class="field-value">${ctx.empresa.cnpj}</div></div>
            ${ctx.empresa.endereco ? `<div style="grid-column:1/-1"><div class="field-label">Endereço</div><div class="field-value">${ctx.empresa.endereco}</div></div>` : ''}
          </div>
        </div>`
    case 'dados_cliente':
      return `
        <div class="section">
          <div class="section-title">Cliente</div>
          <div class="grid">
            <div><div class="field-label">${ctx.cliente.tipoLabel}</div><div class="field-value">${ctx.cliente.nome}</div></div>
            <div><div class="field-label">${ctx.cliente.documentoLabel}</div><div class="field-value">${ctx.cliente.documento}</div></div>
          </div>
        </div>`
    case 'tabela_itens': {
      const linhas = ctx.itens.map((i) => `<tr><td>${i.descricao}</td><td style="text-align:right">${formatBRL(i.valor)}</td></tr>`).join('')
      return `
        <table>
          <thead><tr><th>Descrição</th><th style="text-align:right">Valor</th></tr></thead>
          <tbody>${linhas}</tbody>
        </table>`
    }
    case 'total': {
      const total = ctx.itens.reduce((s, i) => s + i.valor, 0)
      return `<table><tfoot><tr class="total-row"><td style="text-align:right">Total</td><td style="text-align:right;width:120px">${formatBRL(total)}</td></tr></tfoot></table>`
    }
    case 'texto':
      return `<div class="texto">${bloco.texto ?? ''}</div>`
    case 'imagem':
      return bloco.imagem_url ? `<img class="imagem" src="${bloco.imagem_url}" alt="">` : ''
    case 'linha':
      return `<hr class="linha">`
    case 'assinaturas': {
      const linhas = (bloco.assinatura_linhas ?? []).map((l) => `<div class="linha-assinatura">${l}</div>`).join('')
      return `<div class="assinaturas">${linhas}</div>`
    }
    default:
      return ''
  }
}

export function renderPropostaHtml(nomeModelo: string, blocos: PropostaBloco[], ctx: PropostaContexto): string {
  const corpo = blocos.map((b) => renderBloco(b, ctx)).join('\n')
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>${nomeModelo}</title>
  <style>${ESTILO}</style>
</head>
<body>
${corpo}
<script>window.onload = function() { window.print(); }</script>
</body>
</html>`
}
