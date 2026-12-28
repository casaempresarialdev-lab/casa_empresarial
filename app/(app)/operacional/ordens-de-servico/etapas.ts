// Etapas do kanban de Ordens de Serviço. As padrão têm ordem fixa; para avançar de uma para a
// próxima é preciso resolvê-la primeiro (ver "resolvida" em queries.ts) — por isso o avanço
// sempre passa pela ficha da ordem, nunca por arrastar o cartão direto. Cada empresa escolhe
// quais usa e pode incluir etapas próprias (controle interno, sem integração). Motor em
// lib/etapas-processo.ts.
import {
  montarEtapasDe, paraSalvarDe, primeiraEtapaDe, proximaEtapaDe, temEtapaAtiva as temAtiva,
  type DefProcesso, type Etapa,
} from '@/lib/etapas-processo'

export {
  ETAPA_LABEL_MAX, PREFIXO_PERSONALIZADA, indiceEtapa, isPersonalizada, labelEtapa,
  type Etapa, type EtapaSalva,
} from '@/lib/etapas-processo'

export const ETAPAS = [
  { key: 'proposta', label: 'Proposta' },
  { key: 'aprovacao_cliente', label: 'Aprovação do cliente' },
  { key: 'agendar', label: 'Agendar' },
  { key: 'execucao', label: 'Execução' },
  { key: 'concluida', label: 'Concluída' },
] as const

export type EtapaKey = (typeof ETAPAS)[number]['key']

export const ETAPA_PROPOSTA: EtapaKey = 'proposta'
export const ETAPA_APROVACAO_CLIENTE: EtapaKey = 'aprovacao_cliente'
export const ETAPA_AGENDAR: EtapaKey = 'agendar'
export const ETAPA_EXECUCAO: EtapaKey = 'execucao'
export const ETAPA_FINAL: EtapaKey = 'concluida'

export const isEtapa = (v: unknown): v is EtapaKey => ETAPAS.some((e) => e.key === v)

export const DEF_ORDENS_SERVICO: DefProcesso = {
  etapas: ETAPAS,
  final: ETAPA_FINAL,
  vinculadaA: {},
  reserva: ETAPA_PROPOSTA,
  descricao: {
    [ETAPA_PROPOSTA]: 'Proposta com os itens e o valor, emitida para o cliente.',
    [ETAPA_APROVACAO_CLIENTE]: 'Aprovação ou recusa do cliente.',
    [ETAPA_AGENDAR]: 'Dia e horário em que o serviço será realizado.',
    [ETAPA_EXECUCAO]: 'Execução do serviço. Avança com um botão manual, ao concluir.',
    [ETAPA_FINAL]: 'Serviço concluído: a data real é gravada e o recebimento é lançado no Fluxo de Caixa.',
  },
}

/** "Objetivo" de cada coluna do quadro (textos do protótipo). Etapa própria da empresa: controle interno. */
export const OBJETIVO_ETAPA: Record<string, string> = {
  [ETAPA_PROPOSTA]: 'envio de proposta',
  [ETAPA_APROVACAO_CLIENTE]: 'cliente aprova',
  [ETAPA_AGENDAR]: 'marcar data de execução',
  [ETAPA_EXECUCAO]: 'marcar início e fim do serviço',
  [ETAPA_FINAL]: 'feedback do cliente e observações',
}
export const objetivoEtapa = (key: string) => OBJETIVO_ETAPA[key] ?? 'controle interno da empresa'

export const temEtapaAtiva = (etapas: Etapa[]) => temAtiva(DEF_ORDENS_SERVICO, etapas)
export const montarEtapas = (salvas: unknown) => montarEtapasDe(DEF_ORDENS_SERVICO, salvas)
export const paraSalvar = (etapas: Etapa[]) => paraSalvarDe(DEF_ORDENS_SERVICO, etapas)
export const primeiraEtapa = (etapas: Etapa[]) => primeiraEtapaDe(DEF_ORDENS_SERVICO, etapas)

/** Próxima etapa ativa depois da atual; sem nenhuma, "Concluída" (a ordem está pronta) */
export const proximaEtapa = (etapas: Etapa[], atual: string) => proximaEtapaDe(DEF_ORDENS_SERVICO, etapas, atual)
