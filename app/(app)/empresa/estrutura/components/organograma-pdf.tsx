import { Document, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import { CabecalhoPdf, corDaEmpresa, coresPdf } from '@/components/pdf/cabecalho-pdf'
import type { Company } from '../../queries'
import { corDepartamento, type Cargo } from '../tipos'

// Organograma em PDF: a árvore inteira numa página só. A página cresce com a árvore (no mínimo A4 deitado);
// na impressão, "Ajustar à página" encaixa no papel.

const CARTAO_L = 150
const CARTAO_A = 90
const ESPACO_H = 14 // entre cartões vizinhos
const ESPACO_V = 30 // entre níveis
const MARGEM = 28
const TOPO = 96 // cabeçalho
const RODAPE = 40
const LINHA = '#C7CBD1'

const s = StyleSheet.create({
  page: { fontFamily: 'Helvetica', fontSize: 8, color: '#1F2937', paddingHorizontal: MARGEM, paddingTop: 24 },
  cartao: { position: 'absolute', width: CARTAO_L, height: CARTAO_A, borderWidth: 0.75, borderColor: '#E5E7EB', borderTopWidth: 3, borderRadius: 5, backgroundColor: '#FFFFFF', paddingHorizontal: 7, paddingTop: 5, paddingBottom: 5 },
  departamento: { fontSize: 6.5, fontFamily: 'Helvetica-Bold', maxLines: 1, textOverflow: 'ellipsis' },
  cargo: { fontSize: 8.5, fontFamily: 'Helvetica-Bold', color: '#1F2937', marginTop: 1, maxLines: 2, textOverflow: 'ellipsis' },
  pessoa: { flex: 1, fontSize: 6.5, color: '#4B5563', maxLines: 1, textOverflow: 'ellipsis' },
  linhaPessoa: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  avatar: { width: 15, height: 15, borderRadius: 7.5 },
  avatarTexto: { fontSize: 5.5, fontFamily: 'Helvetica-Bold' },
  vago: { fontSize: 6.5, fontFamily: 'Helvetica-Bold', color: '#B45309' },
  linha: { position: 'absolute', backgroundColor: LINHA },
  vazio: { paddingVertical: 24, textAlign: 'center', color: '#9CA3AF', fontSize: 9 },
  rodape: { position: 'absolute', bottom: 16, left: MARGEM, right: MARGEM, flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 0.5, borderTopColor: '#E5E7EB', paddingTop: 5 },
  rodapeTexto: { fontSize: 6.5, color: '#9CA3AF' },
})

type No = Cargo & { filhos: No[] }

function montarArvore(cargos: Cargo[]): No[] {
  const nos = new Map<string, No>(cargos.map((c) => [c.id, { ...c, filhos: [] }]))
  const raizes: No[] = []
  for (const n of nos.values()) {
    const pai = n.superior_id ? nos.get(n.superior_id) : undefined
    if (pai) pai.filhos.push(n)
    else raizes.push(n)
  }
  return raizes
}

type Caixa = { no: No; x: number; y: number }
type Traco = { x: number; y: number; w: number; h: number }

/** Posição de cada cartão e das linhas que ligam chefe e subordinados */
function desenhar(raizes: No[]) {
  const larguras = new Map<string, number>()
  const largura = (n: No): number => {
    const w = Math.max(CARTAO_L + ESPACO_H, n.filhos.reduce((soma, f) => soma + largura(f), 0))
    larguras.set(n.id, w)
    return w
  }
  raizes.forEach(largura)

  const caixas: Caixa[] = []
  const tracos: Traco[] = []
  let altura = 0
  const posicionar = (n: No, x0: number, nivel: number) => {
    const w = larguras.get(n.id)!
    const y = nivel * (CARTAO_A + ESPACO_V)
    const centro = x0 + w / 2
    caixas.push({ no: n, x: centro - CARTAO_L / 2, y })
    altura = Math.max(altura, y + CARTAO_A)
    if (!n.filhos.length) return

    const meio = y + CARTAO_A + ESPACO_V / 2
    tracos.push({ x: centro, y: y + CARTAO_A, w: 0.75, h: ESPACO_V / 2 })
    const totalFilhos = n.filhos.reduce((soma, f) => soma + larguras.get(f.id)!, 0)
    let x = x0 + (w - totalFilhos) / 2
    const centros: number[] = []
    for (const f of n.filhos) {
      const wf = larguras.get(f.id)!
      centros.push(x + wf / 2)
      tracos.push({ x: x + wf / 2, y: meio, w: 0.75, h: ESPACO_V / 2 })
      posicionar(f, x, nivel + 1)
      x += wf
    }
    if (centros.length > 1) tracos.push({ x: centros[0], y: meio, w: centros[centros.length - 1] - centros[0] + 0.75, h: 0.75 })
  }

  let x = 0
  for (const r of raizes) {
    posicionar(r, x, 0)
    x += larguras.get(r.id)!
  }
  return { caixas, tracos, largura: x, altura }
}

const iniciais = (nome: string) => {
  const partes = nome.trim().split(/\s+/)
  return ((partes[0]?.[0] ?? '') + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase()
}

/** Foto redonda (já recortada no navegador) ou as iniciais num círculo na cor clara da empresa */
function Avatar({ nome, foto, cores }: { nome: string; foto?: string; cores: { marca: string; claro: string } }) {
  return foto
    // eslint-disable-next-line jsx-a11y/alt-text
    ? <Image src={foto} style={s.avatar} />
    : (
      <View style={[s.avatar, { backgroundColor: cores.claro, alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={[s.avatarTexto, { color: cores.marca }]}>{iniciais(nome)}</Text>
      </View>
    )
}

function Cartao({ caixa, fotos, cores }: { caixa: Caixa; fotos: Record<string, string>; cores: { marca: string; claro: string } }) {
  const { no } = caixa
  const cor = corDepartamento(no.department_id)
  const pessoas = no.ocupantes
  const visiveis = pessoas.slice(0, 2)
  const resto = pessoas.length - visiveis.length
  return (
    <View style={[s.cartao, { left: caixa.x, top: caixa.y, borderTopColor: cor }]} wrap={false}>
      <Text style={[s.departamento, { color: cor }]}>{no.departamento}</Text>
      <Text style={s.cargo}>{no.nome}</Text>
      <View style={{ marginTop: 'auto' }}>
        {pessoas.length === 0
          ? <Text style={s.vago}>Vago</Text>
          : (
            <>
              {visiveis.map((p) => (
                <View key={p.id} style={s.linhaPessoa}>
                  <Avatar nome={p.nome} foto={fotos[p.id]} cores={cores} />
                  <Text style={s.pessoa}>{p.nome}</Text>
                </View>
              ))}
              {resto > 0 && <Text style={[s.pessoa, { marginTop: 1 }]}>+{resto} {resto === 1 ? 'pessoa' : 'pessoas'}</Text>}
            </>
          )}
      </View>
    </View>
  )
}

export function OrganogramaPdf({ company, cargos, fotos, geradoEm }: {
  company: Company | null
  cargos: Cargo[]
  /** Foto de cada pessoa (id → PNG em data URL); quem não tem fica com as iniciais */
  fotos: Record<string, string>
  geradoEm: string
}) {
  const nomeEmpresa = company?.nome_fantasia || company?.razao_social || 'Empresa'
  const cor = corDaEmpresa(company?.cor_primaria)
  const cores = coresPdf(cor)
  const { caixas, tracos, largura, altura } = desenhar(montarArvore(cargos))

  // A4 deitado no mínimo; maior quando a árvore não cabe
  const larguraPagina = Math.max(842, largura + MARGEM * 2)
  const alturaPagina = Math.max(595, altura + TOPO + RODAPE + 10)
  // Árvore menor que a página: centralizada
  const deslocamento = Math.max(0, (larguraPagina - MARGEM * 2 - largura) / 2)
  const pessoas = cargos.reduce((soma, c) => soma + c.ocupantes.length, 0)

  return (
    <Document title="Organograma" author={company?.razao_social ?? 'Casa Empresarial'} creator="Casa Empresarial">
      <Page size={{ width: larguraPagina, height: alturaPagina }} style={s.page}>
        <CabecalhoPdf
          logoUrl={company?.logo_url}
          nomeEmpresa={nomeEmpresa}
          cor={cor}
          titulo="Organograma"
          subtitulo={`${cargos.length} ${cargos.length === 1 ? 'cargo' : 'cargos'} · ${pessoas} ${pessoas === 1 ? 'pessoa' : 'pessoas'}`}
        />

        {cargos.length === 0
          ? <Text style={s.vazio}>Nenhum cargo cadastrado.</Text>
          : (
            <View style={{ position: 'relative', width: largura, height: altura, marginLeft: deslocamento }}>
              {tracos.map((t, i) => <View key={i} style={[s.linha, { left: t.x, top: t.y, width: t.w, height: t.h }]} />)}
              {caixas.map((c) => <Cartao key={c.no.id} caixa={c} fotos={fotos} cores={cores} />)}
            </View>
          )}

        <View style={s.rodape} fixed>
          <Text style={s.rodapeTexto}>Gerado em {geradoEm}</Text>
          <Text style={s.rodapeTexto}>{nomeEmpresa}</Text>
        </View>
      </Page>
    </Document>
  )
}
