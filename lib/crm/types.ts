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

export const ORIGENS_LEAD = ['Indicação', 'Instagram', 'Facebook', 'WhatsApp', 'Site', 'Evento', 'Outro'] as const
