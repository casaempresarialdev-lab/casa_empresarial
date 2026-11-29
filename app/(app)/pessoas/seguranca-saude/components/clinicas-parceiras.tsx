'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AddButton } from '@/components/ui/add-button'
import { Button } from '@/components/ui/button'
import { ActionMenu } from '@/components/ui/action-menu'
import { Input } from '@/components/ui/input'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { toast } from '@/lib/toast'
import { clinicaSchema } from '@/lib/validations/admissao'
import { excluirClinicaAction, salvarClinicaAction } from '../../../configuracoes/actions'
import { ACEITA_GUIA, ArquivoGuia, conferirGuia, useAbrirGuia } from '../../../configuracoes/components/config-exame'
import type { Clinica } from '../../admissao/queries'

type Campos = { nome: string; endereco: string; telefone: string; orientacoes: string }

/** Cadastro ou edição de uma clínica */
function FormClinica({ companyId, clinica, onFechar }: { companyId: string; clinica: Clinica | null; onFechar: () => void }) {
  const router = useRouter()
  const abrirGuia = useAbrirGuia(companyId)
  const arquivoRef = useRef<HTMLInputElement>(null)
  const [campos, setCampos] = useState<Campos>({
    nome: clinica?.nome ?? '',
    endereco: clinica?.endereco ?? '',
    telefone: clinica?.telefone ?? '',
    orientacoes: clinica?.orientacoes ?? '',
  })
  const [erros, setErros] = useState<Partial<Record<keyof Campos, string>>>({})
  const [guia, setGuia] = useState<File | null>(null)
  const [removerGuia, setRemoverGuia] = useState(false)
  const [salvando, setSalvando] = useState(false)

  const mudar = (c: keyof Campos) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setCampos((v) => ({ ...v, [c]: e.target.value }))
  const guiaAtual = !removerGuia && clinica?.guia_path ? { path: clinica.guia_path, nome: clinica.guia_nome ?? 'Guia de encaminhamento' } : null

  async function salvar(e?: React.FormEvent) {
    e?.preventDefault()
    const parsed = clinicaSchema.safeParse(campos)
    if (!parsed.success) {
      setErros(Object.fromEntries(parsed.error.issues.map((i) => [i.path[0], i.message])))
      return
    }
    setErros({})
    const fd = new FormData()
    for (const [k, v] of Object.entries(parsed.data)) fd.append(k, v)
    if (guia) fd.append('guia', guia)
    if (removerGuia) fd.append('remover_guia', 'true')

    setSalvando(true)
    const r = await toast.promise(salvarClinicaAction(companyId, clinica?.id ?? null, fd), {
      loading: 'Salvando a clínica…',
      success: clinica ? 'Clínica atualizada.' : 'Clínica cadastrada.',
      error: 'Não foi possível salvar a clínica.',
    })
    setSalvando(false)
    if ('error' in r) return
    router.refresh()
    onFechar()
  }

  return (
    <form onSubmit={salvar} noValidate className="flex flex-col gap-3 rounded-xl border p-4" style={{ borderColor: 'var(--color-card-border)', backgroundColor: '#FAFAFA' }}>
      <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>{clinica ? `Editar ${clinica.nome}` : 'Nova clínica'}</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2">
          <Input label="Nome da clínica *" value={campos.nome} onChange={mudar('nome')} error={erros.nome} />
        </div>
        <Input label="Telefone" value={campos.telefone} onChange={mudar('telefone')} error={erros.telefone} placeholder="(71) 3333-3333" />
      </div>
      <Input label="Endereço" value={campos.endereco} onChange={mudar('endereco')} error={erros.endereco} placeholder="Rua, número, bairro, cidade" />
      <div className="flex flex-col gap-1">
        <label htmlFor="clinica-orientacoes" className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>Orientações para o exame</label>
        <textarea
          id="clinica-orientacoes"
          rows={3}
          value={campos.orientacoes}
          onChange={mudar('orientacoes')}
          placeholder="Ex.: levar documento com foto e a carteira de trabalho; jejum de 8 horas."
          className="w-full rounded-lg border px-3 py-2 text-sm resize-y focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]"
          style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', backgroundColor: '#fff' }}
        />
        {erros.orientacoes
          ? <p className="text-xs" style={{ color: 'var(--color-error)' }}>{erros.orientacoes}</p>
          : <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Vêm preenchidas no encaminhamento (admissão e rescisão) e podem ser ajustadas a cada vez.</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>Guia de encaminhamento da clínica</span>
        {guia ? (
          <ArquivoGuia nome={guia.name} onRemover={() => setGuia(null)} />
        ) : guiaAtual ? (
          <ArquivoGuia nome={guiaAtual.nome} onAbrir={() => abrirGuia(guiaAtual.path)} onRemover={() => setRemoverGuia(true)} />
        ) : (
          <div>
            <Button type="button" variant="secondary" size="sm" onClick={() => arquivoRef.current?.click()}>Escolher arquivo</Button>
          </div>
        )}
        <input
          ref={arquivoRef}
          type="file"
          accept={ACEITA_GUIA}
          className="hidden"
          onChange={(e) => { const f = conferirGuia(e.target.files?.[0]); if (f) { setGuia(f); setRemoverGuia(false) } e.target.value = '' }}
        />
        <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>PDF, JPG ou PNG, até 4 MB. Sem guia própria, vai a guia geral (Pessoas → Configurações → Admissão).</p>
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" size="sm" onClick={onFechar} disabled={salvando}>Cancelar</Button>
        <Button type="submit" size="sm" loading={salvando}>{clinica ? 'Salvar clínica' : 'Cadastrar clínica'}</Button>
      </div>
    </form>
  )
}

// Pessoas → Segurança e Saúde → Clínicas parceiras: as clínicas escolhidas nos exames de admissão e rescisão
export function ClinicasParceiras({ companyId, clinicas, temGuiaGeral }: { companyId: string; clinicas: Clinica[]; temGuiaGeral: boolean }) {
  const router = useRouter()
  const abrirGuia = useAbrirGuia(companyId)
  // null = fechado; 'nova' = cadastrar; Clinica = editar
  const [editando, setEditando] = useState<'nova' | Clinica | null>(null)
  const [excluir, setExcluir] = useState<Clinica | null>(null)
  const [ocupado, setOcupado] = useState(false)

  async function confirmarExclusao() {
    if (!excluir) return
    setOcupado(true)
    const r = await toast.promise(excluirClinicaAction(companyId, excluir.id), {
      loading: 'Removendo a clínica…',
      success: 'Clínica removida.',
      error: 'Não foi possível remover.',
    })
    setOcupado(false)
    setExcluir(null)
    if (!('error' in r)) router.refresh()
  }

  return (
    <div className="app-card p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold" style={{ color: 'var(--color-sidebar-text)' }}>
          {clinicas.length === 0 ? 'Nenhuma clínica parceira' : `${clinicas.length} ${clinicas.length === 1 ? 'clínica parceira' : 'clínicas parceiras'}`}
        </p>
        {!editando && <AddButton onClick={() => setEditando('nova')} label="Nova clínica" />}
      </div>

      {editando === 'nova' && <FormClinica companyId={companyId} clinica={null} onFechar={() => setEditando(null)} />}

      {clinicas.length === 0 && editando !== 'nova' && (
        <p className="text-sm rounded-lg border border-dashed px-4 py-5 text-center" style={{ borderColor: 'var(--color-card-border)', color: 'var(--color-text-muted)' }}>
          Cadastre ao menos uma clínica para encaminhar candidatos e funcionários aos exames de admissão e rescisão.
        </p>
      )}

      {clinicas.length > 0 && (
        <ul className="flex flex-col gap-2">
          {clinicas.map((c) =>
            editando !== 'nova' && editando?.id === c.id ? (
              <li key={c.id}><FormClinica companyId={companyId} clinica={c} onFechar={() => setEditando(null)} /></li>
            ) : (
              <li key={c.id} className="flex flex-wrap items-center gap-3 rounded-lg border px-4 py-3" style={{ borderColor: 'var(--color-card-border)' }}>
                <div className="flex-1 min-w-[200px]">
                  <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>{c.nome}</p>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
                    {[c.endereco, c.telefone].filter(Boolean).join(' · ') || 'Sem endereço e telefone'}
                  </p>
                  <p className="text-xs mt-1" style={{ color: c.guia_path ? '#15803D' : 'var(--color-text-muted)' }}>
                    {c.guia_path ? 'Guia própria' : temGuiaGeral ? 'Usa a guia geral' : 'Sem guia'}
                  </p>
                </div>
                <ActionMenu
                  label={`Ações de ${c.nome}`}
                  items={[
                    ...(c.guia_path ? [{ icon: 'eye' as const, label: 'Ver guia', onClick: () => abrirGuia(c.guia_path!) }] : []),
                    { icon: 'pencil', label: 'Editar', onClick: () => setEditando(c), disabled: !!editando },
                    { icon: 'trash', label: 'Remover', tone: 'danger', onClick: () => setExcluir(c), disabled: !!editando },
                  ]}
                />
              </li>
            ),
          )}
        </ul>
      )}

      <ConfirmDialog
        open={!!excluir}
        onClose={() => { if (!ocupado) setExcluir(null) }}
        onConfirm={confirmarExclusao}
        loading={ocupado}
        confirmLabel="Remover clínica"
        title="Remover clínica"
        message={<p>Remover {excluir?.nome}? Ela sai da lista de clínicas; os encaminhamentos já feitos continuam no histórico.</p>}
      />
    </div>
  )
}
