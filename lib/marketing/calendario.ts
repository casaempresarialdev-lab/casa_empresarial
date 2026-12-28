// Listas do Calendário Editorial, iguais às do protótipo do Rodrigo (Marketing > Calendário Editorial).
// Separadas de lib/marketing/constantes.ts, que continua servindo Campanhas.

export const CED_REDES = [
  { id: 'instagram', label: 'Instagram' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'site', label: 'Site' },
] as const

export const CED_FORMATOS = [
  { id: 'post', label: 'Post' },
  { id: 'stories', label: 'Stories' },
  { id: 'reels', label: 'Reels' },
  { id: 'video', label: 'Vídeo' },
  { id: 'artigo', label: 'Artigo' },
  { id: 'email', label: 'E-mail' },
] as const

export const CED_FASES = [
  { id: 'topo', label: 'Topo de funil' },
  { id: 'meio', label: 'Meio de funil' },
  { id: 'fundo', label: 'Fundo de funil' },
] as const

// O id 'ideia' é o que está gravado no banco; na tela aparece "A fazer", como no protótipo
export const CED_STATUS = [
  { id: 'ideia', label: 'A fazer' },
  { id: 'fazendo', label: 'Fazendo' },
  { id: 'feito', label: 'Feito' },
  { id: 'agendado', label: 'Agendado' },
  { id: 'publicado', label: 'Publicado' },
] as const

export type StatusCed = (typeof CED_STATUS)[number]['id']

export const CED_DIAS = ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo'] as const
export const CED_GANCHOS = ['Pergunta', 'Curiosidade', 'Erro comum', 'Promessa', 'Prova social', 'Antes e depois'] as const
export const CED_ESTRATEGIAS = ['Autoridade', 'Conexão', 'Venda', 'Educação'] as const
export const CED_OBJETIVOS = ['Alcance', 'Engajamento', 'Seguidores', 'Vendas'] as const

const achar = (lista: readonly { id: string; label: string }[], id: string | null | undefined) =>
  (id && lista.find((x) => x.id === id)?.label) || null

export const redeCed = (id: string | null | undefined) => achar(CED_REDES, id)
export const formatoCed = (id: string | null | undefined) => achar(CED_FORMATOS, id)
export const faseCed = (id: string | null | undefined) => achar(CED_FASES, id)
export const statusCed = (id: string | null | undefined) => achar(CED_STATUS, id) ?? 'A fazer'

export const ehRedeCed = (id: string): id is (typeof CED_REDES)[number]['id'] => CED_REDES.some((r) => r.id === id)

/** Hoje em São Paulo, como 'AAAA-MM-DD' (igual no servidor, que roda em UTC, e no navegador) */
export function hojeIso() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
}

/** Cor da publicação no calendário (protótipo): concluída, para hoje, atrasada ou agendada */
export type CorPublicacao = 'concluida' | 'hoje' | 'atrasada' | 'agendada'
export function corPublicacao(p: { status: string; data_publicacao: string | null }, hoje = hojeIso()): CorPublicacao {
  if (p.status === 'feito' || p.status === 'publicado') return 'concluida'
  const d = (p.data_publicacao ?? '').slice(0, 10)
  if (d === hoje) return 'hoje'
  return d < hoje ? 'atrasada' : 'agendada'
}

export const COR_PUBLICACAO: Record<CorPublicacao, { label: string; fundo: string; cor: string }> = {
  hoje: { label: 'Para hoje', fundo: '#FEF3C7', cor: '#B45309' },
  atrasada: { label: 'Atrasada', fundo: '#FEE2E2', cor: '#B91C1C' },
  agendada: { label: 'Agendada', fundo: '#DCFCE7', cor: '#15803D' },
  concluida: { label: 'Concluída', fundo: '#F3F4F6', cor: '#6B7280' },
}

export const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
/** '2026-12-01' → 'dez/2026' */
export const mesCurto = (iso: string) => `${MESES_CURTOS[+iso.slice(5, 7) - 1]}/${iso.slice(0, 4)}`

export const dataBr = (iso: string | null | undefined) => {
  if (!iso) return null
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

export const numeroBr = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString('pt-BR'))
