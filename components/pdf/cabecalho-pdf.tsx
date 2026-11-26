import { Image, StyleSheet, Text, View } from '@react-pdf/renderer'
import { DEFAULT_BRAND_COLOR, deriveThemeColors, textoSobreMarca } from '@/lib/theme'

// Padrão dos PDFs do sistema: à esquerda só a marca da empresa; à direita o título e o subtítulo; linha na cor da empresa.
// Tabelas: cabeçalho na cor da empresa; destaques (ex.: feriado) em variações dela.

const s = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 2, paddingBottom: 10, marginBottom: 14 },
  // Logo horizontal ou quadrada: cabe em até 170 × 48, sem distorcer
  logo: { maxWidth: 170, height: 48, objectFit: 'contain', objectPosition: 'left' },
  empresa: { fontSize: 14, fontFamily: 'Helvetica-Bold', color: '#1F2937' },
  direita: { alignItems: 'flex-end', maxWidth: '55%' },
  titulo: { fontSize: 15, fontFamily: 'Helvetica-Bold', color: '#1F2937', textAlign: 'right' },
  subtitulo: { fontSize: 9, color: '#4B5563', marginTop: 2, textAlign: 'right' },
  identificacao: { fontSize: 7.5, color: '#9CA3AF', marginTop: 2, textAlign: 'right' },
})

export const fmtCnpjPdf = (cnpj: string | null | undefined) => {
  const d = (cnpj ?? '').replace(/\D/g, '')
  return d.length === 14 ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : cnpj || '—'
}

/** Cor da empresa válida, ou a padrão da Casa Empresarial */
export const corDaEmpresa = (cor: string | null | undefined) => (cor && /^#[0-9a-f]{6}$/i.test(cor) ? cor : DEFAULT_BRAND_COLOR)

/** Cores das tabelas: cabeçalho na cor da empresa, destaque mais escuro e fundo bem claro, com o texto legível sobre cada uma */
export function coresPdf(cor: string | null | undefined) {
  const base = corDaEmpresa(cor)
  const tema = deriveThemeColors(base)
  return {
    marca: base,
    textoMarca: textoSobreMarca(base),
    forte: tema.darker,
    textoForte: textoSobreMarca(tema.darker),
    claro: tema.brandLight,
  }
}

export function CabecalhoPdf({ logoUrl, nomeEmpresa, cor, titulo, subtitulo, identificacao, fixed }: {
  logoUrl: string | null | undefined
  /** Aparece só quando a empresa não tem logo */
  nomeEmpresa: string
  cor: string | null | undefined
  titulo: string
  subtitulo?: string
  /** Razão social e CNPJ, só nos documentos que exigem a identificação do empregador (holerite, comprovante de ponto) */
  identificacao?: string
  /** Repete em todas as páginas */
  fixed?: boolean
}) {
  return (
    <View style={[s.header, { borderBottomColor: corDaEmpresa(cor) }]} fixed={fixed}>
      {/* eslint-disable-next-line jsx-a11y/alt-text */}
      {logoUrl ? <Image src={logoUrl} style={s.logo} /> : <Text style={s.empresa}>{nomeEmpresa || 'Empresa'}</Text>}
      <View style={s.direita}>
        <Text style={s.titulo}>{titulo}</Text>
        {subtitulo ? <Text style={s.subtitulo}>{subtitulo}</Text> : null}
        {identificacao ? <Text style={s.identificacao}>{identificacao}</Text> : null}
      </View>
    </View>
  )
}
