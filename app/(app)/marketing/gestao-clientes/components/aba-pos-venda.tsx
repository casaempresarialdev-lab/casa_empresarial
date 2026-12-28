'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ActionMenu, type ActionMenuItem } from '@/components/ui/action-menu'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { TABLE_HEAD_STYLE, TABLE_WRAPPER_CLASS, TH_CLASS, ROW_CLASS, ROW_STYLE } from '@/components/ui/table-styles'
import { toast } from '@/lib/toast'
import { dataBr, hojeIso } from '@/lib/marketing/calendario'
import {
  ACAO_OCORRENCIA, brl, tipoContatoPv, TIPOS_CONTATO_PV, TIPOS_LEMBRETE,
  type ClienteGc, type ContatoPv, type Lembrete, type OcorrenciaGc, type SituacaoOcorrencia, type TipoContatoPv, type TipoLembrete,
} from '@/lib/marketing/gestao-clientes'
import {
  alternarLembreteAction, excluirContatoAction, excluirDataPromocionalAction, registrarContatoAction, salvarDataPromocionalAction,
} from '../actions'
import { Ajuda, Selo, Titulo2, Vazio } from './gc-ui'

// Aba Pós-venda (protótipo): ocorrências com clientes, contatos realizados e lembretes.
// Os formulários (Registrar contato e Data promocional) abrem dentro da seção Lembretes, um de cada vez.

const TOM_OC: Record<SituacaoOcorrencia, 'bad' | 'warn' | 'ok'> = { 'Em atraso': 'bad', 'A receber': 'warn', Recebido: 'ok' }
const DIAS_TIPO: Record<7 | 30 | 90, TipoContatoPv> = { 7: 'agradecimento', 30: 'pedido_avaliacao', 90: 'oferta_recompra' }
const areaCls = 'w-full rounded-lg border px-3 py-2 text-sm resize-y focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]'
const areaSty = { borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', backgroundColor: '#fff' }

type Form = null | { tipo: 'promo' } | { tipo: 'contato'; chave?: string; contactId?: string | null; tipoContato?: TipoContatoPv }
type Excluir = null | { tipo: 'contato'; id: string } | { tipo: 'promo'; id: string }

interface Props {
  companyId: string
  ocorrencias: OcorrenciaGc[]
  contatos: ContatoPv[]
  lembretes: Lembrete[]
  clientes: ClienteGc[]
  quemFez: string[]
  semMigration: boolean
}

export function AbaPosVenda({ companyId, ocorrencias, contatos, lembretes, clientes, quemFez, semMigration }: Props) {
  const router = useRouter()
  const [form, setForm] = useState<Form>(null)
  const [salvando, setSalvando] = useState(false)
  const [filtro, setFiltro] = useState<'todos' | TipoLembrete>('todos')
  const [excluir, setExcluir] = useState<Excluir>(null)
  const [excluindo, setExcluindo] = useState(false)

  const n = (s: SituacaoOcorrencia) => ocorrencias.filter((o) => o.situacao === s).length
  const nRecebido = n('Recebido')

  async function salvar(fd: FormData) {
    setSalvando(true)
    const r = form?.tipo === 'promo' ? await salvarDataPromocionalAction(companyId, fd) : await registrarContatoAction(companyId, fd)
    setSalvando(false)
    if ('error' in r) { toast.error(r.error); return }
    toast(form?.tipo === 'promo' ? 'Data promocional adicionada.' : 'Contato registrado.')
    setForm(null)
    router.refresh()
  }

  async function alternar(l: Lembrete) {
    const r = await alternarLembreteAction(companyId, l.chave, l.situacao !== 'feito')
    if ('error' in r) { toast.error(r.error); return }
    router.refresh()
  }

  async function confirmarExclusao() {
    if (!excluir) return
    setExcluindo(true)
    const r = excluir.tipo === 'contato' ? await excluirContatoAction(companyId, excluir.id) : await excluirDataPromocionalAction(companyId, excluir.id)
    setExcluindo(false)
    if ('error' in r) { toast.error(r.error); return }
    toast(excluir.tipo === 'contato' ? 'Contato excluído.' : 'Data promocional excluída.')
    setExcluir(null)
    router.refresh()
  }

  const vistos = lembretes.filter((l) => filtro === 'todos' || l.tipo === filtro)
  const atrasados = lembretes.filter((l) => l.situacao === 'atrasado').length
  const proximos = lembretes.filter((l) => l.situacao === 'aberto' && l.dias <= 7).length
  const feitos = lembretes.filter((l) => l.situacao === 'feito').length

  const itensLembrete = (l: Lembrete): ActionMenuItem[] => [
    ...(l.tipo === 'pc' && l.situacao !== 'feito'
      ? [{ icon: 'users' as const, label: 'Registrar contato', onClick: () => setForm({ tipo: 'contato', chave: l.chave, contactId: l.contactId, tipoContato: DIAS_TIPO[l.diasCompra!] }) }]
      : []),
    l.situacao === 'feito'
      ? { icon: 'chevron-left' as const, label: 'Reabrir', onClick: () => alternar(l) }
      : { icon: 'check' as const, label: 'Marcar como feito', onClick: () => alternar(l) },
    ...(l.promoId ? [{ icon: 'trash' as const, label: 'Excluir', tone: 'danger' as const, onClick: () => setExcluir({ tipo: 'promo', id: l.promoId! }) }] : []),
  ]

  return (
    <div>
      {semMigration && (
        <p className="app-card p-4 mb-4 text-sm" role="alert" style={{ color: '#B91C1C' }}>
          Execute a migration 20261227000136_gestao_clientes.sql no Supabase para usar Contatos realizados e Lembretes.
        </p>
      )}

      {/* Ocorrências com clientes */}
      <Ajuda>Gerada automaticamente com o histórico dos clientes. Mostra o que ainda depende da empresa depois da venda.</Ajuda>
      <p className="text-sm mb-3" style={{ color: 'var(--color-text-muted)' }}>
        {n('A receber')} a receber · {n('Em atraso')} em atraso · {nRecebido} {nRecebido === 1 ? 'recebido' : 'recebidos'}
      </p>
      {ocorrencias.length ? (
        <div className="app-card p-5">
          <div className={TABLE_WRAPPER_CLASS}>
            <table className="w-full text-sm">
              <thead style={TABLE_HEAD_STYLE}>
                <tr>
                  <th className={TH_CLASS}>Cliente</th>
                  <th className={TH_CLASS}>Ocorrência</th>
                  <th className={TH_CLASS}>Data</th>
                  <th className={TH_CLASS}>Valor</th>
                  <th className={TH_CLASS}>Situação</th>
                  <th className={TH_CLASS}>Ação</th>
                </tr>
              </thead>
              <tbody>
                {ocorrencias.map((o) => (
                  <tr key={o.id} className={ROW_CLASS} style={ROW_STYLE}>
                    <td className="px-4 py-3 font-medium" style={{ color: 'var(--color-text-primary)' }}>{o.cliente}</td>
                    <td className="px-4 py-3">{o.descricao}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{dataBr(o.data) ?? '—'}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{brl(o.valor)}</td>
                    <td className="px-4 py-3"><Selo texto={o.situacao} tom={TOM_OC[o.situacao]} /></td>
                    <td className="px-4 py-3">{ACAO_OCORRENCIA[o.situacao]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <Vazio titulo="Nada a acompanhar" texto="Quando houver vendas ou serviços para clientes, o acompanhamento aparece aqui." />
      )}

      {/* Contatos realizados */}
      <Titulo2>Contatos realizados</Titulo2>
      <Ajuda>Agradecimentos, pedidos de avaliação e ofertas de recompra já feitos com os clientes.</Ajuda>
      {contatos.length ? (
        <div className="app-card p-5">
          <div className={TABLE_WRAPPER_CLASS}>
            <table className="w-full text-sm">
              <thead style={TABLE_HEAD_STYLE}>
                <tr>
                  <th className={TH_CLASS}>Cliente</th>
                  <th className={TH_CLASS}>Tipo de contato</th>
                  <th className={TH_CLASS}>Data</th>
                  <th className={TH_CLASS}>Feito por</th>
                  <th className={TH_CLASS}><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {contatos.map((c) => (
                  <tr key={c.id} className={ROW_CLASS} style={ROW_STYLE}>
                    <td className="px-4 py-3 font-medium" style={{ color: 'var(--color-text-primary)' }}>{c.cliente_nome}</td>
                    <td className="px-4 py-3">
                      {tipoContatoPv(c.tipo)}
                      {c.observacao && <span className="block text-xs" style={{ color: 'var(--color-text-muted)' }}>{c.observacao}</span>}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{dataBr(c.data)}</td>
                    <td className="px-4 py-3">{c.feito_por}</td>
                    <td className="px-2 py-3 text-right">
                      <ActionMenu label={`Ações de ${c.cliente_nome} · ${tipoContatoPv(c.tipo)}`}
                        items={[{ icon: 'trash', label: 'Excluir', tone: 'danger', onClick: () => setExcluir({ tipo: 'contato', id: c.id }) }]} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <Vazio titulo="Nenhum contato ainda" texto="Nenhum contato de pós-venda registrado ainda." />
      )}

      {/* Lembretes */}
      <Titulo2>Lembretes</Titulo2>
      <Ajuda>
        Avisos para entrar em contato com o cliente 7, 30 e 90 dias depois da compra, lembrar aniversários (data de nascimento ou de abertura,
        do cadastro de contatos e do CRM) e preparar as datas promocionais.
      </Ajuda>

      {form?.tipo === 'promo' && (
        <CardForm titulo="Nova data promocional" salvando={salvando} onCancel={() => setForm(null)} onSubmit={salvar}>
          <Input id="gc-pn" label="Nome *" name="nome" maxLength={60} placeholder="Ex.: Semana do consumidor" autoFocus />
          <Input id="gc-pd" label="Data *" type="date" name="data" />
        </CardForm>
      )}
      {form?.tipo === 'contato' && (
        <CardForm key={form.chave ?? 'novo'} titulo="Registrar contato de pós-venda" salvando={salvando} onCancel={() => setForm(null)} onSubmit={salvar} quatro>
          <input type="hidden" name="lembrete_chave" value={form.chave ?? ''} />
          <Select id="gc-cc" label="Cliente *" name="contact_id" defaultValue={form.contactId ?? ''} placeholder="Selecione o cliente"
            options={clientes.map((c) => ({ value: c.id, label: c.nome }))} />
          <Select id="gc-ct" label="Tipo de contato *" name="tipo" defaultValue={form.tipoContato ?? ''} placeholder="Selecione o tipo"
            options={TIPOS_CONTATO_PV.map((t) => ({ value: t.id, label: t.label }))} />
          <Input id="gc-cd" label="Data *" type="date" name="data" defaultValue={hojeIso()} />
          <Select id="gc-cp" label="Feito por *" name="feito_por" defaultValue="" placeholder="Selecione quem fez"
            options={quemFez.map((q) => ({ value: q, label: q }))} />
          <div className="flex flex-col gap-1 sm:col-span-2 lg:col-span-4">
            <label htmlFor="gc-co" className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>Observação</label>
            <textarea id="gc-co" name="observacao" rows={3} maxLength={300} className={areaCls} style={areaSty} />
          </div>
        </CardForm>
      )}

      <div className="flex flex-wrap items-center gap-3 mb-3">
        <p className="text-sm mr-auto" style={{ color: 'var(--color-text-muted)' }}>
          {atrasados} {atrasados === 1 ? 'atrasado' : 'atrasados'} · {proximos} nos próximos 7 dias · {feitos} {feitos === 1 ? 'feito' : 'feitos'}
        </p>
        <div className="w-56">
          <Select id="gc-lf" aria-label="Tipo de lembrete" value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)}
            options={[{ value: 'todos', label: 'Todos os tipos' }, ...TIPOS_LEMBRETE.map((t) => ({ value: t.id, label: t.label }))]} />
        </div>
        <Button variant="secondary" onClick={() => setForm({ tipo: 'promo' })}>Data promocional</Button>
        <Button variant="secondary" onClick={() => setForm({ tipo: 'contato' })}>Registrar contato</Button>
      </div>

      {vistos.length ? (
        <div className="app-card p-5">
          <div className={TABLE_WRAPPER_CLASS}>
            <table className="w-full text-sm">
              <thead style={TABLE_HEAD_STYLE}>
                <tr>
                  <th className={TH_CLASS}>Cliente ou ocasião</th>
                  <th className={TH_CLASS}>Lembrete</th>
                  <th className={TH_CLASS}>Data</th>
                  <th className={TH_CLASS}>Situação</th>
                  <th className={TH_CLASS}><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {vistos.map((l) => (
                  <tr key={l.chave} className={ROW_CLASS} style={ROW_STYLE}>
                    <td className="px-4 py-3 font-medium" style={{ color: 'var(--color-text-primary)' }}>{l.quem}</td>
                    <td className="px-4 py-3">{l.texto}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {dataBr(l.data)}
                      {l.situacao !== 'feito' && (
                        <span className="block text-xs" style={{ color: 'var(--color-text-muted)' }}>
                          {l.dias < 0 ? `há ${-l.dias} ${l.dias === -1 ? 'dia' : 'dias'}` : l.dias === 0 ? 'hoje' : `em ${l.dias} ${l.dias === 1 ? 'dia' : 'dias'}`}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {l.situacao === 'feito' ? <Selo texto="Feito" tom="ok" /> : l.situacao === 'atrasado' ? <Selo texto="Atrasado" tom="bad" /> : <Selo texto="Em aberto" tom="warn" />}
                    </td>
                    <td className="px-2 py-3 text-right">
                      <ActionMenu label={`Ações de ${l.quem} · ${l.texto}`} items={itensLembrete(l)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <Vazio titulo="Nenhum lembrete" texto="Quando houver compras, aniversários cadastrados ou datas promocionais, os lembretes aparecem aqui." />
      )}

      <ConfirmDialog
        open={!!excluir}
        onClose={() => { if (!excluindo) setExcluir(null) }}
        onConfirm={confirmarExclusao}
        title={excluir?.tipo === 'promo' ? 'Excluir esta data promocional?' : 'Excluir este contato?'}
        message={excluir?.tipo === 'promo' ? 'Ela será apagada e não dá para desfazer.' : 'O registro sai da lista e não dá para desfazer.'}
        confirmLabel="Excluir"
        loading={excluindo}
      />
    </div>
  )
}

function CardForm({ titulo, salvando, onCancel, onSubmit, quatro, children }: {
  titulo: string; salvando: boolean; onCancel: () => void; onSubmit: (fd: FormData) => void; quatro?: boolean; children: React.ReactNode
}) {
  return (
    <form className="app-card p-6 flex flex-col gap-4 mb-4" noValidate onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }}>
      <h2 className="text-lg font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{titulo}</h2>
      <div className={`grid grid-cols-1 sm:grid-cols-2 gap-4 ${quatro ? 'lg:grid-cols-4' : 'lg:max-w-3xl'}`}>{children}</div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={salvando}>Cancelar</Button>
        <Button type="submit" loading={salvando}>Salvar</Button>
      </div>
    </form>
  )
}
