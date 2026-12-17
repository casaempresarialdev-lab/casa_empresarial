// Tipos do construtor de páginas customizadas (Menu lateral) — sem import server-only, para
// poder ser usado tanto em Server Components/Actions quanto em Client Components.

export type TipoPagina = 'lista' | 'kanban' | 'form' | 'painel' | 'docs' | 'texto'
export type GrupoMenu = 'admin' | 'financeiro' | 'pessoas' | 'operacional' | 'marketing'
export type TipoCampo = 't' | 'l' | 'n' | 'm' | 'd' | 'e' // texto, texto longo, número, moeda, data, escolha

export const TIPOS_PAGINA: Record<TipoPagina, { label: string; descricao: string }> = {
  lista:  { label: 'Lista com cadastro', descricao: 'Tabela de registros com as colunas que você escolher: cadastrar, editar, excluir e buscar.' },
  kanban: { label: 'Kanban com etapas',  descricao: 'Cartões que andam por etapas que você nomear.' },
  form:   { label: 'Formulário',         descricao: 'Campos que você escolhe; cada envio vira uma resposta. Pode gerar um link público para quem não usa o sistema responder.' },
  painel: { label: 'Painel de indicadores', descricao: 'Cartões com números digitados à mão ou calculados a partir de outras páginas que você criou.' },
  docs:   { label: 'Pastas de documentos',  descricao: 'Pastas e documentos: crie pastas e guarde documentos com nome, data e arquivo.' },
  texto:  { label: 'Página de texto',       descricao: 'Título, texto corrido e links úteis, como manuais, regras e contatos.' },
}

export const TIPO_CAMPO_LABEL: Record<TipoCampo, string> = { t: 'Texto', l: 'Texto longo', n: 'Número', m: 'Moeda', d: 'Data', e: 'Escolha' }
export const TIPOS_CAMPO: TipoCampo[] = ['t', 'l', 'n', 'm', 'd', 'e']

export const GRUPOS_MENU: { key: GrupoMenu; label: string }[] = [
  { key: 'admin', label: 'Administrativo' },
  { key: 'financeiro', label: 'Financeiro' },
  { key: 'pessoas', label: 'Pessoas' },
  { key: 'operacional', label: 'Operacional' },
  { key: 'marketing', label: 'Marketing' },
]

export type CampoCustomizado = { id: string; nome: string; tipo: TipoCampo; opcoes?: string[]; obrigatorio: boolean }
export type EtapaKanban = { id: string; nome: string }
export type Indicador = { id: string; nome: string; fonte: 'manual' | 'contagem' | 'soma'; valorManual?: number; paginaRefId?: string; campoRefId?: string; nota?: string }
export type LinkTexto = { nome: string; url: string }

export type ConfigLista  = { nomeSingular: string; campos: CampoCustomizado[] }
export type ConfigKanban = { nomeSingular: string; mostrarValor: boolean; etapas: EtapaKanban[]; campos: CampoCustomizado[] }
export type ConfigForm   = { nomeSingular: string; campos: CampoCustomizado[] }
export type ConfigPainel = { indicadores: Indicador[] }
export type ConfigTexto  = { titulo: string; texto: string; links: LinkTexto[] }
// docs não usa config — as pastas ficam em custom_page_folders

// Mapa pra checar acesso reaproveitando as chaves que já existem no catálogo (lib/acesso/catalogo.ts):
// quem enxerga o dashboard de um grupo enxerga (e administra) as páginas customizadas daquele grupo.
export const GRUPO_DASHBOARD_KEY: Record<GrupoMenu, string> = {
  admin: 'admin.dashboard',
  financeiro: 'financeiro.dashboard',
  pessoas: 'pessoas.dashboard',
  operacional: 'operacional.dashboard',
  marketing: 'marketing.dashboard',
}

function novoId() {
  return Math.random().toString(36).slice(2, 10)
}

/** Config inicial de cada tipo, usada ao criar uma página nova */
export function configPadrao(tipo: TipoPagina): ConfigLista | ConfigKanban | ConfigForm | ConfigPainel | ConfigTexto | Record<string, never> {
  switch (tipo) {
    case 'lista':
    case 'form':
      return { nomeSingular: 'Registro', campos: [{ id: novoId(), nome: 'Nome', tipo: 't', obrigatorio: true }] } satisfies ConfigLista
    case 'kanban':
      return {
        nomeSingular: 'Cartão',
        mostrarValor: false,
        etapas: [
          { id: novoId(), nome: 'A fazer' },
          { id: novoId(), nome: 'Em andamento' },
          { id: novoId(), nome: 'Concluído' },
        ],
        campos: [{ id: novoId(), nome: 'Título', tipo: 't', obrigatorio: true }],
      } satisfies ConfigKanban
    case 'painel':
      return { indicadores: [] } satisfies ConfigPainel
    case 'texto':
      return { titulo: '', texto: '', links: [] } satisfies ConfigTexto
    case 'docs':
      return {}
  }
}

export { novoId }
