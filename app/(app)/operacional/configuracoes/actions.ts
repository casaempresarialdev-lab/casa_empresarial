'use server'

import { semAcesso } from '@/lib/auth/acesso'
import { salvarEtapas } from '../../configuracoes/actions'
import { getEtapasOrdensServico } from '../ordens-de-servico/queries'
import { DEF_ORDENS_SERVICO } from '../ordens-de-servico/etapas'

/** Etapas do kanban de Ordens de Serviço (ver app/(app)/operacional/ordens-de-servico/etapas.ts) */
export async function salvarEtapasOrdensServicoAction(companyId: string, data: unknown) {
  const negado = await semAcesso('operacional.configuracoes', companyId)
  if (negado) return negado

  return salvarEtapas(companyId, data, {
    def: DEF_ORDENS_SERVICO,
    anteriores: getEtapasOrdensServico,
    ocupadas: async (admin, cid, keys) => {
      const { data: rows } = await admin.from('service_orders').select('etapa').eq('company_id', cid).in('etapa', keys)
      return (rows ?? []).map((r) => r.etapa as string)
    },
    tabela: 'service_order_settings',
    rota: '/operacional/ordens-de-servico',
  })
}
