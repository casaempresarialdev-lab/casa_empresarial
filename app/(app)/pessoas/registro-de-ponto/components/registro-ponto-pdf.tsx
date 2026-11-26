import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import { CabecalhoPdf, coresPdf } from '@/components/pdf/cabecalho-pdf'
import type { Company } from '../../../empresa/queries'

export type RegistroPontoPdfDados = {
  /** Ex.: "Novembro 2026 · Fulano" */
  subtitulo: string
  colunas: string[]
  /** Largura de cada coluna (proporção) */
  larguras: number[]
  linhas: string[][]
  geradoEm: string
}

const s = StyleSheet.create({
  page: { fontFamily: 'Helvetica', fontSize: 8, color: '#1F2937', paddingHorizontal: 28, paddingTop: 24, paddingBottom: 40 },
  titulos: { flexDirection: 'row', paddingVertical: 6, paddingHorizontal: 4, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  th: { fontSize: 7.5, fontFamily: 'Helvetica-Bold', paddingHorizontal: 3 },
  linha: { flexDirection: 'row', paddingVertical: 5, paddingHorizontal: 4, borderBottomWidth: 0.5, borderBottomColor: '#E5E7EB' },
  td: { fontSize: 7.5, color: '#4B5563', paddingHorizontal: 3 },
  vazio: { paddingVertical: 24, textAlign: 'center', color: '#9CA3AF', fontSize: 9 },
  rodape: { position: 'absolute', bottom: 16, left: 28, right: 28, flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 0.5, borderTopColor: '#E5E7EB', paddingTop: 5 },
  rodapeTexto: { fontSize: 6.5, color: '#9CA3AF' },
})

// Registro de ponto do mês, no padrão dos relatórios: só a marca, títulos da tabela na cor da empresa
export function RegistroPontoPdf({ company, d }: { company: Company | null; d: RegistroPontoPdfDados }) {
  const cores = coresPdf(company?.cor_primaria)
  const total = d.larguras.reduce((a, b) => a + b, 0)
  const w = (i: number) => `${(d.larguras[i] / total) * 100}%`
  return (
    <Document title={`Registro de Ponto — ${d.subtitulo}`} author={company?.razao_social ?? 'Casa Empresarial'} creator="Casa Empresarial">
      <Page size="A4" orientation="landscape" style={s.page}>
        <CabecalhoPdf
          logoUrl={company?.logo_url}
          nomeEmpresa={company?.nome_fantasia || company?.razao_social || 'Empresa'}
          cor={cores.marca}
          titulo="Registro de Ponto"
          subtitulo={d.subtitulo}
          fixed
        />
        <View style={[s.titulos, { backgroundColor: cores.marca, color: cores.textoMarca }]} fixed>
          {d.colunas.map((c, i) => <Text key={c} style={[s.th, { width: w(i) }]}>{c}</Text>)}
        </View>
        {d.linhas.length === 0 && <Text style={s.vazio}>Nenhum registro neste período.</Text>}
        {d.linhas.map((l, n) => (
          <View key={n} style={s.linha} wrap={false}>
            {l.map((v, i) => <Text key={i} style={[s.td, { width: w(i) }]}>{v}</Text>)}
          </View>
        ))}
        <View style={s.rodape} fixed>
          <Text style={s.rodapeTexto}>Gerado em {d.geradoEm}</Text>
          <Text style={s.rodapeTexto} render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  )
}
