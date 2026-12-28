'use client'

import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { toast } from '@/lib/toast'
import {
  CED_DIAS, CED_ESTRATEGIAS, CED_FASES, CED_FORMATOS, CED_GANCHOS, CED_OBJETIVOS, CED_REDES, CED_STATUS,
} from '@/lib/marketing/calendario'
import { agendarIdeiaAction, salvarIdeiaAction, salvarPublicacaoAction, salvarRegistroRedeAction } from '../actions'
import type { ConteudoMarketing, IdeiaMarketing, RegistroRede } from '../queries'

// Formulários do Calendário Editorial. Como no protótipo, aparecem num card no topo da aba
// (sem pop-up), com Salvar e Cancelar.

const opts = (l: readonly { id: string; label: string }[]) => l.map((x) => ({ value: x.id, label: x.label }))
const optsTxt = (l: readonly string[]) => l.map((x) => ({ value: x, label: x }))
const areaCls = 'w-full rounded-lg border px-3 py-2 text-sm resize-y focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]'
const areaSty = { borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', backgroundColor: '#fff' }

function Area({ id, label, name, defaultValue }: { id: string; label: string; name: string; defaultValue?: string | null }) {
  return (
    <div className="flex flex-col gap-1 sm:col-span-2">
      <label htmlFor={id} className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>{label}</label>
      <textarea id={id} name={name} rows={3} maxLength={1000} defaultValue={defaultValue ?? ''} className={areaCls} style={areaSty} />
    </div>
  )
}

function Ajuda({ children }: { children: React.ReactNode }) {
  return <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{children}</p>
}

function CardForm({ titulo, salvando, onCancel, onSubmit, children }: {
  titulo: string; salvando: boolean; onCancel: () => void; onSubmit: (fd: FormData) => void; children: React.ReactNode
}) {
  return (
    <form
      className="app-card p-6 flex flex-col gap-4 mb-4"
      noValidate
      onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }}
    >
      <h2 className="text-lg font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{titulo}</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{children}</div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={salvando}>Cancelar</Button>
        <Button type="submit" loading={salvando}>Salvar</Button>
      </div>
    </form>
  )
}

/** "Tipo" do Novo item: Publicação (vai para a Agenda) ou Ideia (pauta solta) */
function SeletorTipo({ valor, onChange }: { valor: 'pub' | 'ideia'; onChange: (v: 'pub' | 'ideia') => void }) {
  return (
    <div className="flex flex-col gap-1">
      <Select id="ced-tipo" label="Tipo" value={valor} onChange={(e) => onChange(e.target.value as 'pub' | 'ideia')}
        options={[{ value: 'pub', label: 'Publicação' }, { value: 'ideia', label: 'Ideia' }]} />
      <Ajuda>Ideia é uma pauta solta; a data é opcional. Dá para agendar depois.</Ajuda>
    </div>
  )
}

// ------------------------------------------------------------------
// Publicação
// ------------------------------------------------------------------
export type InicialPublicacao = Partial<Pick<ConteudoMarketing, 'titulo' | 'data_publicacao' | 'formato' | 'canal' | 'fase' | 'status'>>

export function FormPublicacao({ companyId, publicacao, inicial, ideiaId, tipo, onTipo, onSalvo, onCancel }: {
  companyId: string
  publicacao?: ConteudoMarketing | null
  inicial?: InicialPublicacao
  /** Agendar ideia: cria a publicação e marca a ideia como Agendado */
  ideiaId?: string
  tipo?: 'pub' | 'ideia'
  onTipo?: (v: 'pub' | 'ideia') => void
  onSalvo: (data: string) => void
  onCancel: () => void
}) {
  const [salvando, setSalvando] = useState(false)
  const v = publicacao ?? inicial ?? {}
  const titulo = ideiaId ? 'Agendar ideia' : publicacao ? 'Editar publicação' : onTipo ? 'Novo item' : 'Nova publicação'

  async function salvar(fd: FormData) {
    setSalvando(true)
    const r = ideiaId
      ? await agendarIdeiaAction(companyId, ideiaId, fd)
      : await salvarPublicacaoAction(companyId, publicacao?.id ?? null, fd)
    setSalvando(false)
    if ('error' in r) { toast.error(r.error); return }
    toast(ideiaId ? 'Ideia agendada. Ela continua em Ideias, com o status Agendado.' : 'Publicação salva.')
    onSalvo(fd.get('data_publicacao') as string)
  }

  return (
    <CardForm titulo={titulo} salvando={salvando} onCancel={onCancel} onSubmit={salvar}>
      {onTipo && tipo && <SeletorTipo valor={tipo} onChange={onTipo} />}
      <Input id="ced-titulo" label="Título *" name="titulo" defaultValue={v.titulo ?? ''} maxLength={100} />
      <Input id="ced-data" label="Data *" type="date" name="data_publicacao" defaultValue={v.data_publicacao?.slice(0, 10) ?? ''} />
      <Select id="ced-formato" label="Formato" name="formato" defaultValue={v.formato ?? ''} placeholder="Selecione" options={opts(CED_FORMATOS)} />
      <Select id="ced-rede" label="Rede" name="canal" defaultValue={v.canal ?? ''} placeholder="Selecione" options={opts(CED_REDES)} />
      <Select id="ced-fase" label="Etapa do funil" name="fase" defaultValue={v.fase ?? ''} placeholder="Selecione" options={opts(CED_FASES)} />
      <Select id="ced-status" label="Status" name="status" defaultValue={v.status ?? 'ideia'} options={opts(CED_STATUS)} />
    </CardForm>
  )
}

// ------------------------------------------------------------------
// Ideia (ficha de conteúdo completa)
// ------------------------------------------------------------------
export type InicialIdeia = Partial<Omit<IdeiaMarketing, 'id' | 'company_id' | 'created_at' | 'updated_at'>>

export function FormIdeia({ companyId, ideia, inicial, tipo, onTipo, onSalvo, onCancel }: {
  companyId: string
  ideia?: IdeiaMarketing | null
  /** Duplicar: começa com os dados de outra ideia */
  inicial?: InicialIdeia
  tipo?: 'pub' | 'ideia'
  onTipo?: (v: 'pub' | 'ideia') => void
  onSalvo: (id: string) => void
  onCancel: () => void
}) {
  const [salvando, setSalvando] = useState(false)
  const v: InicialIdeia = ideia ?? inicial ?? {}
  const titulo = ideia ? 'Editar ideia' : onTipo ? 'Novo item' : 'Nova ideia'
  const n = (x: number | null | undefined) => (x == null ? '' : String(x))

  async function salvar(fd: FormData) {
    setSalvando(true)
    const r = await salvarIdeiaAction(companyId, ideia?.id ?? null, fd)
    setSalvando(false)
    if ('error' in r) { toast.error(r.error); return }
    toast('Ideia salva.')
    onSalvo(r.id!)
  }

  return (
    <CardForm titulo={titulo} salvando={salvando} onCancel={onCancel} onSubmit={salvar}>
      {onTipo && tipo && <SeletorTipo valor={tipo} onChange={onTipo} />}
      <Select id="cei-status" label="Status" name="status" defaultValue={v.status ?? 'ideia'} options={opts(CED_STATUS)} />
      <Input id="cei-data" label="Data" type="date" name="data" defaultValue={v.data?.slice(0, 10) ?? ''} />
      <Select id="cei-dia" label="Dia" name="dia_semana" defaultValue={v.dia_semana ?? ''} placeholder="Selecione" options={optsTxt(CED_DIAS)} />
      <Select id="cei-rede" label="Rede" name="rede" defaultValue={v.rede ?? ''} placeholder="Selecione" options={opts(CED_REDES)} />
      <Select id="cei-formato" label="Formato" name="formato" defaultValue={v.formato ?? ''} placeholder="Selecione" options={opts(CED_FORMATOS)} />
      <Select id="cei-fase" label="Funil" name="fase" defaultValue={v.fase ?? ''} placeholder="Selecione" options={opts(CED_FASES)} />
      <Select id="cei-gancho-tipo" label="Tipo de gancho" name="tipo_gancho" defaultValue={v.tipo_gancho ?? ''} placeholder="Selecione" options={optsTxt(CED_GANCHOS)} />
      <Input id="cei-tema" label="Tema *" name="titulo" defaultValue={v.titulo ?? ''} maxLength={100} />
      <Area id="cei-gancho" label="Gancho (3 primeiros segundos)" name="gancho" defaultValue={v.gancho} />
      <Area id="cei-roteiro" label="Roteiro / desenvolvimento" name="roteiro" defaultValue={v.roteiro} />
      <Input id="cei-cta" label="CTA" name="cta" defaultValue={v.cta ?? ''} maxLength={150} />
      <div className="hidden sm:block" />
      <Area id="cei-legenda" label="Legenda" name="legenda" defaultValue={v.legenda} />
      <div className="sm:col-span-2">
        <Input id="cei-link" label="Link do post" name="link" inputMode="url" placeholder="https://" defaultValue={v.link ?? ''} maxLength={300} />
      </div>
      <Input id="cei-vw" label="Visualizações" type="number" min={0} name="visualizacoes" defaultValue={n(v.visualizacoes)} />
      <Input id="cei-sv" label="Salvamentos" type="number" min={0} name="salvamentos" defaultValue={n(v.salvamentos)} />
      <Input id="cei-cp" label="Compartilhamentos" type="number" min={0} name="compartilhamentos" defaultValue={n(v.compartilhamentos)} />
      <Input id="cei-ns" label="Novos seguidores" type="number" min={0} name="novos_seguidores" defaultValue={n(v.novos_seguidores)} />
      <Area id="cei-analise" label="Análise / aprendizado" name="analise" defaultValue={v.analise} />
      <Select id="cei-estrategia" label="Estratégia" name="estrategia" defaultValue={v.estrategia ?? ''} placeholder="Selecione" options={optsTxt(CED_ESTRATEGIAS)} />
      <Select id="cei-objetivo" label="Objetivo" name="objetivo" defaultValue={v.objetivo ?? ''} placeholder="Selecione" options={optsTxt(CED_OBJETIVOS)} />
      <Input id="cei-cm" label="Comentários" type="number" min={0} name="comentarios" defaultValue={n(v.comentarios)} />
      <Input id="cei-vp" label="Visitas ao perfil" type="number" min={0} name="visitas_perfil" defaultValue={n(v.visitas_perfil)} />
    </CardForm>
  )
}

// ------------------------------------------------------------------
// Registro mensal de uma rede
// ------------------------------------------------------------------
export function FormRegistro({ companyId, registro, redeInicial, onSalvo, onCancel }: {
  companyId: string
  registro?: RegistroRede | null
  redeInicial?: string
  onSalvo: (rede: string) => void
  onCancel: () => void
}) {
  const [salvando, setSalvando] = useState(false)
  const n = (x: number | null | undefined) => (x == null ? '' : String(x))

  async function salvar(fd: FormData) {
    setSalvando(true)
    const r = await salvarRegistroRedeAction(companyId, registro?.id ?? null, fd)
    setSalvando(false)
    if ('error' in r) { toast.error(r.error); return }
    toast('Registro salvo.')
    onSalvo(fd.get('rede') as string)
  }

  return (
    <CardForm titulo={registro ? 'Editar registro' : 'Novo registro mensal'} salvando={salvando} onCancel={onCancel} onSubmit={salvar}>
      <Select id="cer-rede" label="Rede *" name="rede" defaultValue={registro?.rede ?? redeInicial ?? ''} placeholder="Selecione" options={opts(CED_REDES)} />
      <Input id="cer-mes" label="Mês *" type="month" name="mes" defaultValue={registro?.mes.slice(0, 7) ?? ''} />
      <Input id="cer-sg" label="Seguidores *" type="number" min={0} name="seguidores" defaultValue={n(registro?.seguidores)} />
      <Input id="cer-al" label="Alcance" type="number" min={0} name="alcance" defaultValue={n(registro?.alcance)} />
      <Input id="cer-en" label="Engajamento" type="number" min={0} name="engajamento" defaultValue={n(registro?.engajamento)} />
      <Input id="cer-cm" label="Comentários" type="number" min={0} name="comentarios" defaultValue={n(registro?.comentarios)} />
      <Input id="cer-cu" label="Curtidas" type="number" min={0} name="curtidas" defaultValue={n(registro?.curtidas)} />
    </CardForm>
  )
}

// ------------------------------------------------------------------
// Regras do protótipo para Duplicar e Agendar uma ideia
// ------------------------------------------------------------------

/** Duplicar: copia a ficha, mas limpa data, dia, link, análise e números; status volta para A fazer */
export function inicialDuplicar(i: IdeiaMarketing): InicialIdeia {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id, company_id, created_at, updated_at, ...resto } = i
  return {
    ...resto,
    titulo: `Cópia de ${i.titulo}`.slice(0, 100),
    status: 'ideia',
    data: null, dia_semana: null, link: null, analise: null,
    visualizacoes: null, salvamentos: null, compartilhamentos: null, novos_seguidores: null, comentarios: null, visitas_perfil: null,
  }
}

/** Agendar: a publicação nasce com o tema, a rede, o formato e o funil da ideia */
export function inicialAgendar(i: IdeiaMarketing): InicialPublicacao {
  return {
    titulo: i.titulo,
    canal: i.rede,
    formato: i.formato,
    fase: i.fase,
    status: (['agendado', 'publicado'].includes(i.status) ? 'ideia' : i.status) as InicialPublicacao['status'],
    data_publicacao: i.data,
  }
}
