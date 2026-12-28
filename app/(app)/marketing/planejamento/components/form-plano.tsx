'use client'

import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { toast } from '@/lib/toast'
import { PL_AREAS, PL_ENCERRAMENTOS, PL_FREQUENCIAS, PL_OBJETIVOS, PL_PRIORIDADES, type Plano } from '@/lib/marketing/planejamento'
import { salvarPlanoAction } from '../actions'

// Formulário do plano (protótipo): card no topo da página, em 2 colunas, só o Tema é obrigatório.
// O status é automático; o campo "Encerrar plano" marca Concluído ou Cancelado.

const ops = (l: readonly string[]) => l.map((x) => ({ value: x, label: x }))
const areaCls = 'w-full rounded-lg border px-3 py-2 text-sm resize-y focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]'
const areaSty = { borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', backgroundColor: '#fff' }

function Area({ id, label, name, defaultValue, max = 1000 }: { id: string; label: string; name: string; defaultValue?: string | null; max?: number }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>{label}</label>
      <textarea id={id} name={name} rows={3} maxLength={max} defaultValue={defaultValue ?? ''} className={areaCls} style={areaSty} />
    </div>
  )
}

const n = (v: number | null | undefined) => (v == null ? '' : String(v))

export function FormPlano({ companyId, plano, responsaveis, onSalvo, onCancel }: {
  companyId: string
  plano?: Plano | null
  responsaveis: string[]
  onSalvo: (id: string) => void
  onCancel: () => void
}) {
  const [salvando, setSalvando] = useState(false)
  const p = plano ?? null
  // Responsável que saiu da equipe continua aparecendo no plano antigo
  const pessoas = p?.responsavel && !responsaveis.includes(p.responsavel) ? [p.responsavel, ...responsaveis] : responsaveis

  async function enviar(fd: FormData) {
    setSalvando(true)
    const r = await salvarPlanoAction(companyId, p?.id ?? null, fd)
    setSalvando(false)
    if ('error' in r) { toast.error(r.error); return }
    toast('Plano salvo.')
    onSalvo(r.id)
  }

  return (
    <form className="app-card p-6 flex flex-col gap-4 mb-4" noValidate onSubmit={(e) => { e.preventDefault(); enviar(new FormData(e.currentTarget)) }}>
      <h2 className="text-lg font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{p ? 'Editar plano' : 'Novo plano'}</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Select id="pl-area" label="Área" name="area" defaultValue={p?.area ?? ''} placeholder="Selecione" options={ops(PL_AREAS)} />
        <Input id="pl-tema" label="Tema *" name="tema" defaultValue={p?.tema ?? ''} maxLength={150} autoFocus />
        <Area id="pl-motivo" label="Motivo" name="motivo" defaultValue={p?.motivo} />
        <Area id="pl-meta" label="Meta" name="meta" defaultValue={p?.meta} />
        <Input id="pl-indicador" label="Indicador" name="indicador" defaultValue={p?.indicador ?? ''} maxLength={150} />
        <Input id="pl-vi" label="Valor inicial" type="number" step="any" name="valor_inicial" defaultValue={n(p?.valor_inicial)} />
        <Input id="pl-va" label="Valor atual" type="number" step="any" name="valor_atual" defaultValue={n(p?.valor_atual)} />
        <Input id="pl-vt" label="Valor-alvo" type="number" step="any" name="valor_alvo" defaultValue={n(p?.valor_alvo)} />
        <Area id="pl-acao" label="Plano de ação" name="plano_acao" defaultValue={p?.plano_acao} max={2000} />
        <Select id="pl-resp" label="Responsável" name="responsavel" defaultValue={p?.responsavel ?? ''} placeholder="Selecione" options={ops(pessoas)} />
        <Input id="pl-inicio" label="Início" type="date" name="inicio" defaultValue={p?.inicio ?? ''} />
        <Input id="pl-prazo" label="Prazo" type="date" name="prazo" defaultValue={p?.prazo ?? ''} />
        <Select id="pl-freq" label="Frequência de revisão" name="frequencia" defaultValue={p?.frequencia ?? ''} placeholder="Selecione" options={ops(PL_FREQUENCIAS)} />
        <Select id="pl-prio" label="Prioridade" name="prioridade" defaultValue={p?.prioridade ?? ''} placeholder="Selecione" options={ops(PL_PRIORIDADES)} />
        <Select id="pl-enc" label="Encerrar plano" name="encerramento" defaultValue={p?.encerramento ?? ''} placeholder="Em aberto (status automático)" options={ops(PL_ENCERRAMENTOS)} />
        <Select id="pl-obj" label="Objetivo" name="objetivo" defaultValue={p?.objetivo ?? ''} placeholder="Selecione" options={ops(PL_OBJETIVOS)} />
        <Select id="pl-alerta" label="Ir para Alerta" name="ir_para_alerta" defaultValue={p ? (p.ir_para_alerta ? 'Sim' : 'Não') : ''} placeholder="Selecione" options={ops(['Sim', 'Não'])} />
        <Area id="pl-obs" label="Observações" name="observacoes" defaultValue={p?.observacoes} />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={salvando}>Cancelar</Button>
        <Button type="submit" loading={salvando}>Salvar</Button>
      </div>
    </form>
  )
}
