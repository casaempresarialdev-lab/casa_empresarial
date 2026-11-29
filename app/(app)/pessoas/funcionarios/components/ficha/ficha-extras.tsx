'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { toast } from '@/lib/toast'
import { ROTULO_SITUACAO, ROTULO_STATUS, calcularPeriodos, fimDasFerias, fmt } from '@/lib/ferias/regras'
import { RESULTADO_ASO, ROTULO_TIPO_SS, seloValidade } from '@/lib/seguranca'
import { rotuloAusencia } from '@/lib/validations/ausencias'
import { baixarHolerite } from '@/components/modules/folha/baixar-holerite'
import { reciboFeriasAction } from '../../../ferias/actions'
import { getAnexoAusenciaUrlAction, resumoFichaAction, type ResumoFicha } from '../../actions-ficha'
import type { Company } from '../../../../empresa/queries'
import { nomeDaEscala } from '@/lib/escala/descricao'
import { ModalPadrao } from '../../../escala-de-trabalho/components/modal-padrao'

const hojeIso = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())

// Uma leitura por ficha aberta, compartilhada pelas abas
const cache = new Map<string, Promise<{ error: string } | ResumoFicha>>()

function useResumo(employeeId: string, versao = 0) {
  const [dados, setDados] = useState<ResumoFicha | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  useEffect(() => {
    let ativo = true
    if (!cache.has(employeeId)) cache.set(employeeId, resumoFichaAction(employeeId))
    cache.get(employeeId)!.then((r) => {
      if (!ativo) return
      if ('error' in r) { setErro(r.error); cache.delete(employeeId) } else setDados(r)
    })
    return () => { ativo = false }
  }, [employeeId, versao])
  return { dados, erro }
}

/** Depois de salvar ou mudar algo nos outros módulos, a próxima abertura lê de novo */
export const esquecerResumo = (employeeId: string) => cache.delete(employeeId)

function Selo({ texto, fundo, cor }: { texto: string; fundo: string; cor: string }) {
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap" style={{ backgroundColor: fundo, color: cor }}>{texto}</span>
}

function Linha({ titulo, detalhe, aside }: { titulo: React.ReactNode; detalhe?: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3" style={{ borderColor: 'var(--color-card-border)' }}>
      <div className="flex-1 min-w-[180px]">
        <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>{titulo}</p>
        {detalhe && <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-muted)' }}>{detalhe}</p>}
      </div>
      {aside && <div className="flex flex-wrap items-center gap-2">{aside}</div>}
    </li>
  )
}

const Vazio = ({ children }: { children: React.ReactNode }) => <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>{children}</p>

function Carregando({ erro }: { erro: string | null }) {
  return <Vazio>{erro ?? 'Carregando…'}</Vazio>
}

// ── Férias: períodos aquisitivos e as férias da pessoa, com o recibo ───────────

export function FeriasFicha({ employeeId, companyId, nome, admissao, company }: { employeeId: string; companyId: string; nome: string; admissao: string | null; company: Company | null }) {
  const { dados, erro } = useResumo(employeeId)
  const [baixando, setBaixando] = useState<string | null>(null)
  if (!dados) return <Carregando erro={erro} />

  const hoje = hojeIso()
  const periodos = calcularPeriodos(admissao, hoje, dados.ferias).slice().reverse()

  async function recibo(id: string, inicio: string, dias: number) {
    setBaixando(id)
    try {
      await toast.promise((async () => {
        const r = await reciboFeriasAction(companyId, id)
        if ('error' in r) return r
        await baixarHolerite({ company, employee: r.employee, competencia: `Férias de ${fmt(inicio)} a ${fmt(fimDasFerias(inicio, dias))}`, documento: r.recibo, responsavel: dados!.responsavel, pagamentoEm: r.recibo.resumo.pagamentoEm }, `recibo-ferias-${inicio}-${nome.split(' ')[0].toLowerCase()}`)
        return { success: true as const }
      })(), { loading: 'Gerando o recibo…', success: 'Recibo de férias baixado.', error: 'Não foi possível gerar o recibo.' })
    } catch {
      // A mensagem já apareceu
    }
    setBaixando(null)
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>Períodos aquisitivos</h3>
        {periodos.length === 0 ? <Vazio>Sem data de admissão, os períodos não são calculados.</Vazio> : (
          <ul className="flex flex-col gap-2">
            {periodos.map((p) => (
              <Linha
                key={p.inicio}
                titulo={`${fmt(p.inicio)} a ${fmt(p.fim)}`}
                detalhe={p.situacao === 'em_aquisicao'
                  ? `Em aquisição · gozar até ${fmt(p.concessivoFim)}`
                  : `Saldo de ${p.saldo} ${p.saldo === 1 ? 'dia' : 'dias'} · gozar até ${fmt(p.concessivoFim)}`}
                aside={<Selo {...ROTULO_SITUACAO[p.situacao]} />}
              />
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>Férias e recibos</h3>
          <Link href="/pessoas/ferias" className="text-xs font-semibold hover:underline" style={{ color: 'var(--color-brand)' }}>Programar em Férias</Link>
        </div>
        {dados.ferias.length === 0 ? <Vazio>Nenhuma férias registrada.</Vazio> : (
          <ul className="flex flex-col gap-2">
            {dados.ferias.map((f) => (
              <Linha
                key={f.id}
                titulo={`${fmt(f.data_inicio)} a ${fmt(fimDasFerias(f.data_inicio, f.dias))}`}
                detalhe={[`${f.dias} dias`, f.dias_abono ? `${f.dias_abono} vendidos` : null, f.resposta].filter(Boolean).join(' · ')}
                aside={<>
                  <Selo {...ROTULO_STATUS[f.status]} />
                  {f.status === 'aprovada' && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => recibo(f.id, f.data_inicio, f.dias)} loading={baixando === f.id}>
                      <Icon name="download" size={14} /> Recibo
                    </Button>
                  )}
                </>}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

// ── Exames e atestados ────────────────────────────────────────────────────────

export function ExamesFicha({ employeeId, documentos }: {
  employeeId: string
  /** ASO admissional e demissional anexados (abrem no visualizador da ficha) */
  documentos: { label: string; abrir: (() => void) | null }[]
}) {
  const { dados, erro } = useResumo(employeeId)
  const hoje = hojeIso()

  async function anexo(id: string) {
    const r = await getAnexoAusenciaUrlAction(employeeId, id)
    if (!r.url) { toast.error(r.error ?? 'Não foi possível abrir o anexo.'); return }
    window.open(r.url, '_blank', 'noopener')
  }

  const asos = dados?.saude.filter((s) => s.tipo === 'aso') ?? []
  const outros = dados?.saude.filter((s) => s.tipo !== 'aso') ?? []

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>Admissional e demissional</h3>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {documentos.map((d) => (
            <Linha
              key={d.label}
              titulo={d.label}
              detalhe={d.abrir ? 'ASO anexado' : 'Não anexado'}
              aside={d.abrir ? <Button type="button" variant="ghost" size="sm" onClick={d.abrir}><Icon name="eye" size={14} /> Ver</Button> : undefined}
            />
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>Exames periódicos e outros registros</h3>
          <Link href="/pessoas/seguranca-saude" className="text-xs font-semibold hover:underline" style={{ color: 'var(--color-brand)' }}>Registrar em Segurança e Saúde</Link>
        </div>
        {!dados ? <Carregando erro={erro} /> : asos.length + outros.length === 0 ? <Vazio>Nenhum registro de segurança e saúde.</Vazio> : (
          <ul className="flex flex-col gap-2">
            {[...asos, ...outros].map((s) => {
              const selo = seloValidade(s.data_vencimento, hoje)
              return (
                <Linha
                  key={s.id}
                  titulo={s.titulo}
                  detalhe={[ROTULO_TIPO_SS[s.tipo] ?? s.tipo, s.data ? fmt(s.data) : null, s.resultado ? RESULTADO_ASO[s.resultado] ?? s.resultado : null, s.data_vencimento ? `vence em ${fmt(s.data_vencimento)}` : null].filter(Boolean).join(' · ')}
                  aside={selo ? <Selo {...selo} /> : undefined}
                />
              )
            })}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>Atestados e ausências justificadas</h3>
          <Link href="/pessoas/registro-de-ponto?aba=ausencias" className="text-xs font-semibold hover:underline" style={{ color: 'var(--color-brand)' }}>Ver no Registro de ponto</Link>
        </div>
        {!dados ? <Carregando erro={erro} /> : dados.atestados.length === 0 ? <Vazio>Nenhum atestado ou ausência registrada.</Vazio> : (
          <ul className="flex flex-col gap-2">
            {dados.atestados.map((a) => (
              <Linha
                key={a.id}
                titulo={`${rotuloAusencia(a.tipo)} · ${a.data_inicio === a.data_fim ? fmt(a.data_inicio) : `${fmt(a.data_inicio)} a ${fmt(a.data_fim)}`}`}
                detalhe={a.motivo ?? undefined}
                aside={<>
                  <Selo {...(a.status === 'abonado' ? { texto: 'Abonado', fundo: '#DCFCE7', cor: '#15803D' } : a.status === 'recusado' ? { texto: 'Recusado', fundo: '#FEE2E2', cor: '#B91C1C' } : { texto: 'Pendente', fundo: '#FEF3C7', cor: '#B45309' })} />
                  {a.temAnexo && <Button type="button" variant="ghost" size="sm" onClick={() => anexo(a.id)}><Icon name="eye" size={14} /> Anexo</Button>}
                </>}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

// ── Escala ────────────────────────────────────────────────────────────────────

export function EscalaResumo({ employeeId, companyId, nome, cargo, podeEditar }: { employeeId: string; companyId: string; nome: string; cargo: string | null; podeEditar: boolean }) {
  const router = useRouter()
  const [versao, setVersao] = useState(0)
  const [editando, setEditando] = useState(false)
  const { dados, erro } = useResumo(employeeId, versao)
  if (!dados) return <Carregando erro={erro} />
  const r = dados.escala

  const modal = editando && (
    <ModalPadrao
      companyId={companyId}
      pessoa={r ? { id: employeeId, nome, cargo } : undefined}
      disponiveis={r ? undefined : [{ id: employeeId, nome, cargo }]}
      atual={r}
      inicioSugerido={hojeIso()}
      onClose={() => setEditando(false)}
      onSalvo={() => { setEditando(false); esquecerResumo(employeeId); setVersao((v) => v + 1); router.refresh() }}
    />
  )

  if (!r) {
    return (
      <>
        <div className="flex flex-wrap items-center gap-3">
          <Vazio>Sem escala definida.</Vazio>
          {podeEditar && <Button type="button" variant="secondary" size="sm" onClick={() => setEditando(true)}><Icon name="plus" size={14} /> Definir escala</Button>}
        </div>
        {modal}
      </>
    )
  }

  const nomeEscala = nomeDaEscala(r)
  const almoco = r.hora_almoco_inicio && r.hora_almoco_fim ? ` · intervalo ${r.hora_almoco_inicio.slice(0, 5)}–${r.hora_almoco_fim.slice(0, 5)}` : ''
  const vigencia = r.data_inicio > hojeIso() ? `A partir de ${fmt(r.data_inicio)}` : `Desde ${fmt(r.data_inicio)}${r.data_fim ? ` até ${fmt(r.data_fim)}` : ''}`

  return (
    <>
    <ul className="flex flex-col gap-2">
      <Linha
        titulo={nomeEscala}
        detalhe={`${r.hora_entrada.slice(0, 5)}–${r.hora_saida.slice(0, 5)}${almoco} · ${vigencia}`}
        aside={<>
          {podeEditar && <Button type="button" variant="ghost" size="sm" onClick={() => setEditando(true)}><Icon name="pencil" size={14} /> Editar escala</Button>}
          <Link href="/pessoas/escala-de-trabalho" className="text-xs font-semibold hover:underline" style={{ color: 'var(--color-brand)' }}>Abrir no quadro</Link>
        </>}
      />
    </ul>
    {modal}
    </>
  )
}
