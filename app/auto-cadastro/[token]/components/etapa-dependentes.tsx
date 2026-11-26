'use client'

import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Icon } from '@/components/ui/icon'
import { toast } from '@/lib/toast'
import { maskCpf } from '@/app/(app)/pessoas/funcionarios/components/ficha/ficha-config'
import { PARENTESCOS, docsDoDependente, idade, type DependenteInput, type DocDependenteKey, type Parentesco } from '@/lib/dependentes'

const MAX_ARQUIVO = 20 * 1024 * 1024

/** Dependente no formulário: os dados, os arquivos escolhidos agora e os que já existem (edição pelo painel) */
export type DependenteForm = DependenteInput & {
  uid: string
  arquivos: Partial<Record<DocDependenteKey, File>>
  existentes: DocDependenteKey[]
}

/** Como vem do banco, para preencher o formulário */
export type DependenteInicial = Omit<DependenteInput, 'parentesco'> & { id: string; parentesco: Parentesco; docs: string[] }

export const novoDependente = (): DependenteForm => ({
  uid: Math.random().toString(36).slice(2),
  nome: '', cpf: '', nascimento: '', parentesco: '', invalido: false, arquivos: {}, existentes: [],
})

export const dependenteDoBanco = (d: DependenteInicial): DependenteForm => ({
  uid: d.id, id: d.id, nome: d.nome, cpf: maskCpf(d.cpf ?? ''), nascimento: d.nascimento ?? '', parentesco: d.parentesco,
  invalido: d.invalido, arquivos: {}, existentes: d.docs as DocDependenteKey[],
})

// Etapa "Dependentes": um bloco por dependente, com os documentos do parentesco e da idade
export function EtapaDependentes({ deps, onChange, pendencias }: {
  deps: DependenteForm[]
  onChange: (deps: DependenteForm[]) => void
  /** O que falta em cada dependente (por índice), depois de tentar avançar */
  pendencias: Record<number, string[]>
}) {
  const mudar = (i: number, parcial: Partial<DependenteForm>) => onChange(deps.map((d, j) => (j === i ? { ...d, ...parcial } : d)))

  function anexar(i: number, key: DocDependenteKey, file: File | undefined) {
    if (!file) return
    if (file.size > MAX_ARQUIVO) { toast.error(`"${file.name}" passa de 20 MB.`); return }
    mudar(i, { arquivos: { ...deps[i].arquivos, [key]: file } })
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
        Informe cada dependente e anexe os documentos pedidos. A lista muda conforme o parentesco e a idade. Imagem (JPG, PNG) ou PDF, até 20 MB cada.
      </p>
      {deps.map((d, i) => {
        const falta = pendencias[i] ?? []
        const anos = idade(d.nascimento)
        const docs = d.parentesco ? docsDoDependente(d) : []
        return (
          <section key={d.uid} className="rounded-xl border p-4 flex flex-col gap-4" style={{ borderColor: falta.length ? '#F87171' : 'var(--color-card-border)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>
                Dependente {i + 1}{d.nome ? ` · ${d.nome}` : ''}{anos !== null ? ` · ${anos} ${anos === 1 ? 'ano' : 'anos'}` : ''}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="sm:col-span-2">
                <Input label="* Nome completo" value={d.nome} onChange={(e) => mudar(i, { nome: e.target.value })} />
              </div>
              <Select
                label="* Parentesco"
                options={PARENTESCOS}
                placeholder="Selecionar..."
                value={d.parentesco}
                onChange={(e) => mudar(i, { parentesco: e.target.value as Parentesco })}
              />
              <Input label="* Data de nascimento" type="date" value={d.nascimento} onChange={(e) => mudar(i, { nascimento: e.target.value })} />
              <Input label="* CPF" inputMode="numeric" placeholder="000.000.000-00" value={d.cpf} onChange={(e) => mudar(i, { cpf: maskCpf(e.target.value) })} />
            </div>

            <label className="flex items-start gap-2.5 text-sm cursor-pointer" style={{ color: 'var(--color-text-secondary)' }}>
              <input type="checkbox" className="mt-0.5 w-4 h-4 shrink-0" style={{ accentColor: 'var(--color-brand)' }} checked={d.invalido} onChange={(e) => mudar(i, { invalido: e.target.checked })} />
              <span>
                <span className="font-medium">Dependente inválido ou incapaz</span>
                <span className="block text-xs mt-0.5" style={{ color: 'var(--color-text-muted)' }}>Pede o atestado ou o laudo médico.</span>
              </span>
            </label>

            {!d.parentesco ? (
              <p className="text-sm rounded-lg border border-dashed px-4 py-3 text-center" style={{ borderColor: 'var(--color-card-border)', color: 'var(--color-text-muted)' }}>
                Escolha o parentesco para ver os documentos.
              </p>
            ) : (
              <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                {docs.map((doc) => {
                  const file = d.arquivos[doc.key]
                  const jaEnviado = d.existentes.includes(doc.key)
                  const tem = !!file || jaEnviado
                  const destacar = !tem && doc.obrigatorio && falta.includes(doc.label)
                  return (
                    <li
                      key={doc.key}
                      className="flex items-center gap-3 rounded-xl border px-3.5 py-3"
                      style={{ borderColor: destacar ? '#F87171' : tem ? 'var(--color-brand)' : 'var(--color-card-border)', backgroundColor: tem ? 'var(--color-brand-light)' : '#fff' }}
                    >
                      <span className="shrink-0" style={{ color: tem ? 'var(--color-brand)' : 'var(--color-text-muted)' }}><Icon name="file" size={18} /></span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold truncate" title={doc.label} style={{ color: 'var(--color-text-primary)' }}>{doc.obrigatorio && '* '}{doc.label}</p>
                        <p className="text-xs truncate" style={{ color: 'var(--color-text-muted)' }}>
                          {file ? file.name : jaEnviado ? 'Já enviado' : doc.ajuda ?? (doc.obrigatorio ? 'Obrigatório' : 'Opcional')}
                        </p>
                      </div>
                      {file ? (
                        <button type="button" onClick={() => { const a = { ...d.arquivos }; delete a[doc.key]; mudar(i, { arquivos: a }) }} className="text-xs font-medium px-2 py-1 rounded-lg shrink-0 hover:bg-white/70" style={{ color: '#B91C1C' }}>
                          Remover
                        </button>
                      ) : (
                        <label className="text-xs font-medium px-2 py-1 rounded-lg cursor-pointer shrink-0 hover:bg-[var(--color-brand-light)]" style={{ color: 'var(--color-brand)' }}>
                          {jaEnviado ? 'Trocar' : 'Anexar'}
                          <input type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => { anexar(i, doc.key, e.target.files?.[0]); e.target.value = '' }} />
                        </label>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}

            {falta.length > 0 && (
              <p className="text-xs" style={{ color: 'var(--color-error)' }}>Falta: {falta.join(', ')}.</p>
            )}
          </section>
        )
      })}
    </div>
  )
}
