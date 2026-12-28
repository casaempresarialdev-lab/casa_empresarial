// Padrão das tabelas das telas (protótipo do Rodrigo, "linha do autor"):
// cabeçalho em faixa areia-clara com cantos arredondados, texto cinza pequeno, sem caixa alta;
// linhas separadas por um traço cinza fino, sem zebrado; ao passar o mouse, um tom dourado bem leve.

/** Wrapper da tabela: rolagem horizontal */
export const TABLE_WRAPPER_CLASS = 'overflow-x-auto'

/** O fundo fica em cada célula do cabeçalho (TH_CLASS), para os cantos arredondados da faixa */
export const TABLE_HEAD_STYLE = {}

export const TH_CLASS =
  'text-left px-[14px] py-3 text-xs font-semibold bg-[#F6F3EC] text-[#4b5563] whitespace-nowrap first:rounded-l-[10px] last:rounded-r-[10px]'

export const ROW_CLASS =
  'border-b transition-colors bg-white hover:bg-[color-mix(in_srgb,var(--color-brand)_5%,white)]'

export const ROW_STYLE = { borderColor: 'var(--color-card-border)' }
