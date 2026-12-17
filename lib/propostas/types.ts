// Tipos do construtor de modelos de Proposta (sem dependência server-only) — usados tanto pelo
// editor (Client Component) quanto pelo renderizador de HTML (lib/propostas/render.ts).

export type PropostaBlocoTipo =
  | 'logo'
  | 'titulo'
  | 'data'
  | 'dados_empresa'
  | 'dados_cliente'
  | 'tabela_itens'
  | 'total'
  | 'texto'
  | 'imagem'
  | 'linha'
  | 'assinaturas'

export type PropostaBloco = {
  id: string
  tipo: PropostaBlocoTipo
  /** titulo: texto simples · texto: HTML rico (negrito/itálico/sublinhado/listas) */
  texto?: string
  data_modo?: 'hoje' | 'fixa'
  data_fixa?: string
  imagem_url?: string
  /** rótulos das linhas de assinatura, ex.: ["Cliente", "Empresa"] */
  assinatura_linhas?: string[]
}

export const BLOCO_LABEL: Record<PropostaBlocoTipo, string> = {
  logo:          'Logo',
  titulo:        'Título',
  data:          'Data',
  dados_empresa: 'Dados da empresa',
  dados_cliente: 'Dados do cliente',
  tabela_itens:  'Tabela de itens',
  total:         'Total',
  texto:         'Texto livre',
  imagem:        'Imagem',
  linha:         'Linha divisória',
  assinaturas:   'Assinaturas',
}

export const BLOCO_DESCRICAO: Record<PropostaBlocoTipo, string> = {
  logo:          'Logo da empresa, se houver uma cadastrada.',
  titulo:        'Um texto de destaque, ex.: "Proposta Comercial".',
  data:          'Data de hoje (atualiza sozinha) ou uma data fixa.',
  dados_empresa: 'Razão social, CNPJ e endereço da empresa.',
  dados_cliente: 'Nome/razão social e documento do cliente — preenchido na hora de usar.',
  tabela_itens:  'Lista de produtos/serviços com valores — preenchida na hora de usar.',
  total:         'Soma automática dos itens.',
  texto:         'Texto livre, com negrito, itálico, sublinhado e listas.',
  imagem:        'Uma imagem (banner, foto de produto, etc).',
  linha:         'Uma linha divisória simples.',
  assinaturas:   'Linhas de assinatura, uma por rótulo.',
}

/** Atalhos de texto pronto pro bloco "texto livre" */
export const TEXTOS_PRONTOS: { label: string; html: string }[] = [
  { label: 'Condições de pagamento', html: '<p><strong>Condições de pagamento:</strong> à vista ou conforme combinado, via PIX, transferência ou cartão.</p>' },
  { label: 'Validade da proposta', html: '<p>Esta proposta é válida por <strong>7 dias</strong> a partir da data de emissão.</p>' },
  { label: 'Observações', html: '<p>Observações: —</p>' },
]

export type PropostaContexto = {
  empresa: { nome: string; cnpj: string; logo_url: string | null; endereco: string }
  cliente: { tipoLabel: string; nome: string; documentoLabel: string; documento: string }
  itens: { descricao: string; valor: number }[]
}

/** Endereço formatado da empresa pro bloco "dados_empresa" — usado tanto em Proposta quanto na OS */
export function enderecoEmpresa(c: { logradouro: string | null; numero: string | null; bairro: string | null; cidade: string | null; uf: string | null } | null): string {
  if (!c) return ''
  const linha1 = [c.logradouro, c.numero].filter(Boolean).join(', ')
  const linha2 = [c.bairro, c.cidade && c.uf ? `${c.cidade}/${c.uf}` : c.cidade].filter(Boolean).join(' - ')
  return [linha1, linha2].filter(Boolean).join(' — ')
}

/** Layout padrão (sem modelo escolhido) — equivalente ao PDF fixo que a Proposta da OS já usava */
export const BLOCOS_PADRAO: PropostaBloco[] = [
  { id: 'padrao-logo', tipo: 'logo' },
  { id: 'padrao-titulo', tipo: 'titulo', texto: 'Proposta de Serviço' },
  { id: 'padrao-data', tipo: 'data', data_modo: 'hoje' },
  { id: 'padrao-dados-empresa', tipo: 'dados_empresa' },
  { id: 'padrao-dados-cliente', tipo: 'dados_cliente' },
  { id: 'padrao-tabela', tipo: 'tabela_itens' },
  { id: 'padrao-total', tipo: 'total' },
  { id: 'padrao-assinaturas', tipo: 'assinaturas', assinatura_linhas: ['Cliente', 'Empresa'] },
]
