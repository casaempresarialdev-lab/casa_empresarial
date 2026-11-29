'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Modal } from '@/components/ui/modal'
import { baixarHolerite } from '@/components/modules/folha/baixar-holerite'
import { somarDias } from '@/lib/escala/periodo'
import { ROTULO_STATUS, fimDasFerias, fmt } from '@/lib/ferias/regras'
import { toast } from '@/lib/toast'
import { cancelarFeriasAction, decidirFeriasAction, reciboFeriasAction } from '../actions'
import type { FeriasEquipe } from '../queries'
import type { Company } from '../../../empresa/queries'

const FMT_DATA_HORA = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })

function Selo({ texto, fundo, cor }: { texto: string; fundo: string; cor: string }) {
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap" style={{ backgroundColor: fundo, color: cor }}>{texto}</span>
}

/**
 * Detalhe de umas férias: aprovadas (recibo e cancelamento) ou pedido aguardando (aprovar ou recusar, com o motivo).
 * Aberto pelo quadro da escala de trabalho.
 */
export function DetalheFerias({ ferias: f, nome, companyId, company, responsavel, hoje, onClose, onMudou }: {
  ferias: FeriasEquipe
  nome: string
  companyId: string
  company: Company | null
  responsavel: 'sistema' | 'contabilidade'
  hoje: string
  onClose: () => void
  /** Aprovou, recusou ou cancelou: a tela atualiza */
  onMudou: () => void
}) {
  const [modo, setModo] = useState<'ver' | 'recusar' | 'cancelar'>('ver')
  const [resposta, setResposta] = useState('')
  const [processando, setProcessando] = useState(false)

  const fim = fimDasFerias(f.data_inicio, f.dias)
  const pedido = f.status === 'solicitada'
  const selo = pedido ? ROTULO_STATUS[f.status]
    : f.data_inicio <= hoje && fim >= hoje ? { texto: 'Em férias', fundo: '#DCFCE7', cor: '#15803D' }
      : fim < hoje ? { texto: 'Concluída', fundo: '#F3F4F6', cor: '#6B7280' }
        : { texto: 'Programada', fundo: 'var(--color-brand-light)', cor: 'var(--color-brand)' }

  async function decidir(decisao: 'aprovada' | 'recusada') {
    setProcessando(true)
    const r = await toast.promise(decidirFeriasAction(companyId, f.id, decisao, decisao === 'recusada' ? resposta : undefined), {
      loading: decisao === 'aprovada' ? 'Aprovando…' : 'Recusando…',
      success: decisao === 'aprovada' ? `Férias de ${nome} aprovadas.` : 'Pedido recusado.',
      error: 'Não foi possível concluir.',
    })
    setProcessando(false)
    if (!('error' in r)) onMudou()
  }

  async function cancelar() {
    setProcessando(true)
    const r = await toast.promise(cancelarFeriasAction(companyId, f.id), { loading: 'Cancelando…', success: 'Férias canceladas.', error: 'Não foi possível cancelar.' })
    setProcessando(false)
    if (!('error' in r)) onMudou()
  }

  async function recibo() {
    try {
      await toast.promise((async () => {
        const r = await reciboFeriasAction(companyId, f.id)
        if ('error' in r) return r
        await baixarHolerite({ company, employee: r.employee, competencia: `Férias de ${fmt(f.data_inicio)} a ${fmt(fim)}`, documento: r.recibo, responsavel, pagamentoEm: r.recibo.resumo.pagamentoEm }, `recibo-ferias-${f.data_inicio}-${r.employee.nome.split(' ')[0].toLowerCase()}`)
        return { success: true as const }
      })(), { loading: 'Gerando o recibo…', success: 'Recibo de férias baixado.', error: 'Não foi possível gerar o recibo.' })
    } catch {
      // A mensagem de erro já apareceu
    }
  }

  const linha = (rotulo: string, valor: React.ReactNode) => (
    <div className="flex justify-between gap-4 text-sm py-1.5 border-b last:border-b-0" style={{ borderColor: 'var(--color-card-border)' }}>
      <span style={{ color: 'var(--color-text-muted)' }}>{rotulo}</span>
      <span className="text-right font-medium" style={{ color: 'var(--color-text-primary)' }}>{valor}</span>
    </div>
  )

  return (
    <Modal open onClose={() => { if (!processando) onClose() }} title={pedido ? 'Pedido de férias' : 'Férias'} description={nome}>
      <div className="flex flex-col gap-4">
        <div><Selo {...selo} /></div>
        <div className="flex flex-col">
          {linha('Período', `${fmt(f.data_inicio)} a ${fmt(fim)}`)}
          {linha('Dias de descanso', f.dias)}
          {f.dias_abono ? linha('Dias vendidos (abono)', f.dias_abono) : null}
          {linha('Volta ao trabalho', fmt(somarDias(fim, 1)))}
          {f.periodo_inicio ? linha('Período aquisitivo', `a partir de ${fmt(f.periodo_inicio)}`) : null}
          {linha(pedido ? 'Pedido em' : 'Lançada em', FMT_DATA_HORA.format(new Date(f.created_at)))}
          {!pedido && f.decidido_por_nome ? linha('Aprovada por', `${f.decidido_por_nome}${f.decidido_em ? ` em ${FMT_DATA_HORA.format(new Date(f.decidido_em))}` : ''}`) : null}
          {f.observacao ? linha('Observação', f.observacao) : null}
          {f.resposta ? linha('Resposta', f.resposta) : null}
        </div>

        {modo === 'recusar' && (
          <div className="flex flex-col gap-1">
            <label htmlFor="detalhe-ferias-resposta" className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>Motivo da recusa (opcional)</label>
            <textarea id="detalhe-ferias-resposta" rows={3} maxLength={500} value={resposta} onChange={(e) => setResposta(e.target.value)}
              className="w-full rounded-lg border px-3 py-2 text-sm resize-y focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]"
              style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', backgroundColor: '#fff' }} />
            <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>A pessoa vê esta resposta em Minhas férias.</p>
          </div>
        )}
        {modo === 'cancelar' && (
          <p className="text-sm rounded-lg px-3 py-2.5" style={{ backgroundColor: '#FEF2F2', color: '#991B1B' }}>
            Cancelar estas férias? Os dias voltam ao saldo do período e contam normalmente no ponto, e o recibo de férias sai do fluxo de caixa.
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          {modo !== 'ver' ? (
            <>
              <Button type="button" variant="secondary" onClick={() => setModo('ver')} disabled={processando}>Voltar</Button>
              {modo === 'recusar'
                ? <Button type="button" variant="danger" loading={processando} onClick={() => decidir('recusada')}>Recusar pedido</Button>
                : <Button type="button" variant="danger" loading={processando} onClick={cancelar}>Cancelar férias</Button>}
            </>
          ) : pedido ? (
            <>
              <Button type="button" variant="ghost" style={{ color: '#B91C1C' }} disabled={processando} onClick={() => setModo('recusar')}>Recusar</Button>
              <Button type="button" loading={processando} onClick={() => decidir('aprovada')}>Aprovar</Button>
            </>
          ) : (
            <>
              {fim >= hoje && <Button type="button" variant="ghost" style={{ color: '#B91C1C' }} onClick={() => setModo('cancelar')}>Cancelar férias</Button>}
              <Button type="button" variant="secondary" onClick={recibo}><Icon name="download" size={15} /> Recibo de férias</Button>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}
