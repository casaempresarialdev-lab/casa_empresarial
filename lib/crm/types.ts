// CRM (Marketing) — tipos e vocabulário sem nenhum import de servidor, pra poder ser usado tanto
// no client quanto no server (mesmo motivo do lib/propostas/types.ts).

export type EtapaLead =
  | 'novo' | 'em_contato' | 'reuniao_marcada' | 'proposta_enviada' | 'proposta_aprovada'
  | 'nao_confirmado' | 'convertido'

/** Funil (colunas do Kanban), na ordem. "Não confirmado" e "Convertido" ficam fora do funil. */
export const ETAPAS_FUNIL: { key: EtapaLead; label: string }[] = [
  { key: 'novo', label: 'Novo' },
  { key: 'em_contato', label: 'Em contato' },
  { key: 'reuniao_marcada', label: 'Reunião marcada' },
  { key: 'proposta_enviada', label: 'Proposta enviada' },
  { key: 'proposta_aprovada', label: 'Proposta aprovada' },
]

export const ETAPA_LABEL: Record<EtapaLead, string> = {
  novo: 'Novo',
  em_contato: 'Em contato',
  reuniao_marcada: 'Reunião marcada',
  proposta_enviada: 'Proposta enviada',
  proposta_aprovada: 'Proposta aprovada',
  nao_confirmado: 'Não confirmado',
  convertido: 'Convertido',
}

export const isEtapaFunil = (e: EtapaLead) => ETAPAS_FUNIL.some((x) => x.key === e)

/** Origens do protótipo do Rodrigo (item 1 do PDF, dez/2026). Leads antigos com outra origem continuam exibindo o texto gravado. */
export const ORIGENS_LEAD = ['Email marketing', 'Instagram', 'YouTube', 'Indicação', 'Site', 'WhatsApp', 'Outro'] as const

/** Origem para exibir: "Outro: feira da cidade" quando a origem é Outro e o meio foi informado */
export function origemTexto(origem: string | null, origemOutro?: string | null) {
  if (!origem) return 'Não informada'
  return origem === 'Outro' && origemOutro ? `Outro: ${origemOutro}` : origem
}

/** Selo da etapa no protótipo: verde nas etapas avançadas, vermelho em não confirmado, amarelo no resto */
export function corEtapa(e: EtapaLead): { fundo: string; cor: string } {
  if (e === 'reuniao_marcada' || e === 'proposta_enviada' || e === 'proposta_aprovada' || e === 'convertido') return { fundo: '#DCFCE7', cor: '#15803D' }
  if (e === 'nao_confirmado') return { fundo: '#FEE2E2', cor: '#B91C1C' }
  return { fundo: '#FEF3C7', cor: '#B45309' }
}
