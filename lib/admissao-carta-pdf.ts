import { jsPDF } from 'jspdf'

/** Logo já baixada (PNG ou JPEG), para o cabeçalho */
export type LogoCarta = { dados: Uint8Array; formato: 'PNG' | 'JPEG' }

const hexParaRgb = (hex: string): [number, number, number] => {
  const h = /^#[0-9a-f]{6}$/i.test(hex) ? hex.slice(1) : 'A88E5D'
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

/**
 * PDF da carta proposta aceita: o texto como o candidato leu e o registro do aceite (data, hora e IP).
 * Gerado no servidor, no momento do aceite, e guardado nos arquivos do funcionário.
 * Cabeçalho no padrão dos PDFs do sistema (components/pdf/cabecalho-pdf.tsx): só a marca, título à direita, linha na cor da empresa.
 */
export function gerarCartaPdf(opcoes: {
  empresa: string
  candidato: string
  conteudo: string
  aceitaEm: string
  ip: string | null
  /** Aceite registrado no painel por um usuário (candidato aceitou pessoalmente) */
  registradoPor?: string
  logo?: LogoCarta | null
  cor?: string | null
}) {
  const { empresa, candidato, conteudo, aceitaEm, ip, registradoPor, logo, cor } = opcoes
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const margem = 56
  const largura = doc.internal.pageSize.getWidth() - margem * 2
  const fimDaPagina = doc.internal.pageSize.getHeight() - margem
  let y = margem

  function escrever(texto: string, tamanho: number, negrito = false, entrelinha = 1.45) {
    doc.setFont('helvetica', negrito ? 'bold' : 'normal')
    doc.setFontSize(tamanho)
    for (const linha of doc.splitTextToSize(texto, largura) as string[]) {
      if (y > fimDaPagina) { doc.addPage(); y = margem }
      doc.text(linha, margem, y)
      y += tamanho * entrelinha
    }
  }

  // Cabeçalho: logo (até 170 × 48, sem distorcer) ou o nome da empresa; título à direita
  const alturaCabecalho = 48
  let comLogo = false
  if (logo) {
    try {
      const { width, height } = doc.getImageProperties(logo.dados)
      const escala = Math.min(170 / width, alturaCabecalho / height)
      const w = width * escala, h = height * escala
      doc.addImage(logo.dados, logo.formato, margem, y + (alturaCabecalho - h) / 2, w, h)
      comLogo = true
    } catch {
      // Logo em formato não suportado: fica o nome
    }
  }
  const meio = y + alturaCabecalho / 2
  if (!comLogo) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(14)
    doc.text(empresa, margem, meio + 5)
  }
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.setTextColor(31, 41, 55)
  doc.text('Carta proposta', margem + largura, meio + 5, { align: 'right' })
  y += alturaCabecalho + 10
  doc.setDrawColor(...hexParaRgb(cor ?? ''))
  doc.setLineWidth(2)
  doc.line(margem, y, margem + largura, y)
  doc.setLineWidth(1)
  y += 30

  escrever(conteudo, 11)
  y += 24

  if (y > fimDaPagina - 70) { doc.addPage(); y = margem }
  doc.setDrawColor(200)
  doc.line(margem, y, margem + largura, y)
  y += 20
  escrever('Registro do aceite', 10, true)
  escrever(registradoPor
    ? `Aceite de ${candidato} registrado no sistema por ${registradoPor} em ${aceitaEm} (horário de Brasília).`
    : `Aceita por ${candidato} em ${aceitaEm} (horário de Brasília)${ip ? `, a partir do IP ${ip}` : ''}.`, 10)

  return Buffer.from(doc.output('arraybuffer'))
}

/** Baixa a logo da empresa para o cabeçalho; sem logo ou em formato não suportado (SVG, WebP), devolve null */
export async function baixarLogoCarta(url: string | null | undefined): Promise<LogoCarta | null> {
  if (!url) return null
  try {
    const r = await fetch(url)
    if (!r.ok) return null
    const tipo = r.headers.get('content-type') ?? ''
    const formato = tipo.includes('png') ? 'PNG' : tipo.includes('jpeg') || tipo.includes('jpg') ? 'JPEG' : null
    return formato ? { dados: new Uint8Array(await r.arrayBuffer()), formato } : null
  } catch {
    return null
  }
}
