import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import { CabecalhoPdf, coresPdf } from '@/components/pdf/cabecalho-pdf'
import type { Company } from '../../../empresa/queries'
import { maskCnpj } from '../../funcionarios/components/ficha/ficha-config'

export type RegistroPontoPdfDados = {
  /** Ex.: "Novembro 2026 · Fulano" */
  subtitulo: string
  colunas: string[]
  /** Largura de cada coluna (proporção) */
  larguras: number[]
  linhas: string[][]
  geradoEm: string
  /** Centraliza as colunas a partir da segunda (quadro) */
  centralizar?: boolean
  /** Texto depois da tabela (ex.: a legenda do quadro) */
  nota?: string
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

export type EspelhoPontoDados = {
  /** Competência, ex.: "Novembro 2026 (21/10 a 20/11)" */
  periodo: string
  geradoEm: string
  pessoas: {
    nome: string
    detalhe: string
    /** Data, Previsto, Registros, Horas, Situação */
    linhas: string[][]
    /** Totais do período, ex.: [['Horas trabalhadas', '168h'], ['Faltas', '1']] */
    totais: [string, string][]
  }[]
}

const COLUNAS_ESPELHO = ['Data', 'Previsto', 'Registros', 'Horas', 'Situação']
const LARGURAS_ESPELHO = ['14%', '13%', '45%', '10%', '18%']

const e = StyleSheet.create({
  pessoa: { marginBottom: 8 },
  nome: { fontSize: 11, fontFamily: 'Helvetica-Bold', color: '#1F2937' },
  detalhe: { fontSize: 8, color: '#6B7280', marginTop: 2 },
  totais: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 10 },
  total: { fontSize: 8, color: '#4B5563' },
  totalValor: { fontFamily: 'Helvetica-Bold', color: '#1F2937' },
  assinaturas: { flexDirection: 'row', gap: 40, marginTop: 44 },
  assinatura: { flex: 1, borderTopWidth: 0.75, borderTopColor: '#6B7280', paddingTop: 4 },
  assinaturaTexto: { fontSize: 7.5, color: '#4B5563', textAlign: 'center' },
  declaracao: { fontSize: 7.5, color: '#6B7280', marginTop: 18 },
})

/**
 * Espelho de ponto: uma seção por colaborador, cada uma começando em página nova, com o cabeçalho,
 * os dias do período, os totais e o espaço para a assinatura dele no fim.
 */
export function EspelhoPontoPdf({ company, d }: { company: Company | null; d: EspelhoPontoDados }) {
  const cores = coresPdf(company?.cor_primaria)
  const empresa = company?.nome_fantasia || company?.razao_social || 'Empresa'
  const identificacao = company ? [company.razao_social, company.cnpj ? `CNPJ ${maskCnpj(company.cnpj)}` : null].filter(Boolean).join(' · ') : undefined
  return (
    <Document title={`Espelho de ponto — ${d.periodo}`} author={company?.razao_social ?? 'Casa Empresarial'} creator="Casa Empresarial">
      {d.pessoas.map((p, n) => (
        <Page key={n} size="A4" orientation="landscape" style={s.page}>
          <CabecalhoPdf logoUrl={company?.logo_url} nomeEmpresa={empresa} cor={cores.marca} titulo="Espelho de ponto" subtitulo={d.periodo} identificacao={identificacao} fixed />
          <View style={e.pessoa}>
            <Text style={e.nome}>{p.nome}</Text>
            {p.detalhe ? <Text style={e.detalhe}>{p.detalhe}</Text> : null}
          </View>
          <View style={[s.titulos, { backgroundColor: cores.marca, color: cores.textoMarca }]} fixed>
            {COLUNAS_ESPELHO.map((c, i) => <Text key={c} style={[s.th, { width: LARGURAS_ESPELHO[i] }]}>{c}</Text>)}
          </View>
          {p.linhas.length === 0 && <Text style={s.vazio}>Nenhum registro neste período.</Text>}
          {p.linhas.map((l, i) => (
            <View key={i} style={s.linha} wrap={false}>
              {l.map((v, j) => <Text key={j} style={[s.td, { width: LARGURAS_ESPELHO[j] }]}>{v}</Text>)}
            </View>
          ))}
          {/* Totais, declaração e assinatura ficam juntos, no fim da seção */}
          <View wrap={false}>
            <View style={e.totais}>
              {p.totais.map(([r, v]) => <Text key={r} style={e.total}>{r}: <Text style={e.totalValor}>{v}</Text></Text>)}
            </View>
            <Text style={e.declaracao}>Declaro que os registros acima correspondem à minha jornada de trabalho no período.</Text>
            <View style={e.assinaturas}>
              <View style={e.assinatura}><Text style={e.assinaturaTexto}>{p.nome}</Text></View>
              <View style={[e.assinatura, { flex: 0.45 }]}><Text style={e.assinaturaTexto}>Data</Text></View>
            </View>
          </View>
          <View style={s.rodape} fixed>
            <Text style={s.rodapeTexto}>Gerado em {d.geradoEm}</Text>
            <Text style={s.rodapeTexto} render={({ subPageNumber, subPageTotalPages }) => `${p.nome} · página ${subPageNumber} de ${subPageTotalPages}`} />
          </View>
        </Page>
      ))}
    </Document>
  )
}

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
          {d.colunas.map((c, i) => <Text key={`${c}-${i}`} style={[s.th, { width: w(i) }, d.centralizar && i > 0 ? { textAlign: 'center', paddingHorizontal: 0 } : {}]}>{c}</Text>)}
        </View>
        {d.linhas.length === 0 && <Text style={s.vazio}>Nenhum registro neste período.</Text>}
        {d.linhas.map((l, n) => (
          <View key={n} style={s.linha} wrap={false}>
            {l.map((v, i) => <Text key={i} style={[s.td, { width: w(i) }, d.centralizar && i > 0 ? { textAlign: 'center', paddingHorizontal: 0 } : {}]}>{v}</Text>)}
          </View>
        ))}
        {d.nota && <Text style={{ marginTop: 8, fontSize: 6.5, color: '#6B7280' }}>{d.nota}</Text>}
        <View style={s.rodape} fixed>
          <Text style={s.rodapeTexto}>Gerado em {d.geradoEm}</Text>
          <Text style={s.rodapeTexto} render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  )
}
