'use client'

import { Input } from '@/components/ui/input'
import { EXPERIENCIA_MAX_DIAS, conferirExperiencia, diasDeExperiencia } from '@/lib/admissao-decisoes'

/** Experiência: cada período liga e desliga; ligado, pede a data. Ponto: a resposta precisa ser dada. */
export type DecisoesForm = { exp1: boolean; fim1: string; exp2: boolean; fim2: string; registra_ponto: '' | 'sim' | 'nao' }
export const decisoesVazias: DecisoesForm = { exp1: false, fim1: '', exp2: false, fim2: '', registra_ponto: '' }

export const tipoDe = (t: string | null | undefined) => ({ clt: t === 'clt', pj: t === 'pj' || t === 'autonomo' })

/** Campos para o servidor */
export function camposDecisoes(d: DecisoesForm): Record<string, string> {
  return {
    fim_experiencia_1: d.exp1 ? d.fim1 : '',
    fim_experiencia_2: d.exp1 && d.exp2 ? d.fim2 : '',
    registra_ponto: d.registra_ponto,
  }
}

/** Mensagem do que falta ou está errado, ou null */
export function faltaDecidir(d: DecisoesForm, tipoContrato: string | null | undefined, dataAdmissao: string) {
  const { clt, pj } = tipoDe(tipoContrato)
  if (clt) {
    if (d.exp1 && !d.fim1) return 'Informe a data do fim do 1º período de experiência.'
    if (d.exp1 && d.exp2 && !d.fim2) return 'Informe a data do fim da prorrogação.'
    const c = camposDecisoes(d)
    const erro = conferirExperiencia(dataAdmissao, c.fim_experiencia_1 || null, c.fim_experiencia_2 || null)
    if (erro) return erro
  }
  if (!pj && !d.registra_ponto) return 'Informe se a pessoa vai registrar o ponto.'
  return null
}

function Chave({ ligado, onChange, rotulo }: { ligado: boolean; onChange: (v: boolean) => void; rotulo: string }) {
  return (
    <div className="flex items-center gap-3 select-none">
      <button
        type="button"
        role="switch"
        aria-checked={ligado}
        aria-label={rotulo}
        onClick={() => onChange(!ligado)}
        className="relative inline-block w-10 h-6 p-0 rounded-full transition-colors shrink-0 cursor-pointer"
        style={{ backgroundColor: ligado ? 'var(--color-brand)' : '#D1D5DB' }}
      >
        <span className={`absolute left-0 top-1 w-4 h-4 rounded-full bg-white shadow transition-transform ${ligado ? 'translate-x-5' : 'translate-x-1'}`} />
      </button>
      <span onClick={() => onChange(!ligado)} className="text-sm font-medium cursor-pointer" style={{ color: 'var(--color-text-secondary)' }}>{rotulo}</span>
    </div>
  )
}

function SimNao({ id, label, valor, onChange, dica }: { id: string; label: string; valor: '' | 'sim' | 'nao'; onChange: (v: 'sim' | 'nao') => void; dica?: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="text-sm font-medium mb-1" style={{ color: 'var(--color-text-secondary)' }}>{label}</legend>
      <div className="flex gap-2">
        {(['sim', 'nao'] as const).map((v) => {
          const marcado = valor === v
          return (
            <label
              key={v}
              className="flex-1 h-10 flex items-center justify-center gap-2 rounded-lg border text-sm cursor-pointer select-none"
              style={{
                borderColor: marcado ? 'var(--color-brand)' : 'var(--color-card-border)',
                backgroundColor: marcado ? 'var(--color-brand-light)' : '#fff',
                color: marcado ? 'var(--color-brand)' : 'var(--color-text-primary)',
                fontWeight: marcado ? 600 : 400,
              }}
            >
              <input type="radio" name={id} className="sr-only" checked={marcado} onChange={() => onChange(v)} />
              {v === 'sim' ? 'Sim' : 'Não'}
            </label>
          )
        })}
      </div>
      {dica && <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{dica}</p>}
    </fieldset>
  )
}

// Decisões da finalização: os períodos de experiência (CLT) e o registro de ponto.
// O acesso ao sistema não é perguntado: o convite sai na hora, com o perfil Funcionário.
export function DecisoesFinalizacao({ tipoContrato, email, dataAdmissao, valor, onChange }: {
  tipoContrato: string | null | undefined
  email: string | null
  dataAdmissao: string
  valor: DecisoesForm
  onChange: (d: DecisoesForm) => void
}) {
  const { clt, pj } = tipoDe(tipoContrato)
  const set = (mudanca: Partial<DecisoesForm>) => onChange({ ...valor, ...mudanca })
  const dias1 = valor.exp1 && valor.fim1 ? diasDeExperiencia(dataAdmissao, valor.fim1) : 0
  const dias2 = valor.exp1 && valor.exp2 && valor.fim2 ? diasDeExperiencia(dataAdmissao, valor.fim2) : 0

  return (
    <div className="flex flex-col gap-4">
      {clt && (
        <div className="flex flex-col gap-3 rounded-xl border p-4" style={{ borderColor: 'var(--color-card-border)' }}>
          <div>
            <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>Contrato de experiência</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-muted)' }}>Até {EXPERIENCIA_MAX_DIAS} dias no total, prorrogável uma única vez (CLT). Desligado, a pessoa entra sem experiência.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Chave rotulo="1º período" ligado={valor.exp1} onChange={(v) => set({ exp1: v, ...(v ? {} : { exp2: false }) })} />
              {valor.exp1 && (
                <Input
                  label="Fim do 1º período *"
                  type="date"
                  min={dataAdmissao || undefined}
                  value={valor.fim1}
                  onChange={(e) => set({ fim1: e.target.value })}
                  hint={dias1 ? `${dias1} ${dias1 === 1 ? 'dia' : 'dias'} contando a admissão` : undefined}
                />
              )}
            </div>
            <div className="flex flex-col gap-2">
              <div className={valor.exp1 ? '' : 'opacity-50 pointer-events-none'}>
                <Chave rotulo="2º período (prorrogação)" ligado={valor.exp1 && valor.exp2} onChange={(v) => set({ exp2: v })} />
              </div>
              {valor.exp1 && valor.exp2 && (
                <Input
                  label="Fim da prorrogação *"
                  type="date"
                  min={valor.fim1 || dataAdmissao || undefined}
                  value={valor.fim2}
                  onChange={(e) => set({ fim2: e.target.value })}
                  hint={dias2 ? `${dias2} dias no total${dias2 > EXPERIENCIA_MAX_DIAS ? ` (passa de ${EXPERIENCIA_MAX_DIAS})` : ''}` : undefined}
                />
              )}
            </div>
          </div>
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
        {!pj && (
          <SimNao id="registra-ponto" label="Registra ponto? *" valor={valor.registra_ponto} onChange={(v) => set({ registra_ponto: v })} dica="Bate o ponto no sistema, com o PIN da conta dele." />
        )}
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium mb-1" style={{ color: 'var(--color-text-secondary)' }}>Acesso ao sistema</span>
          <p className="text-sm rounded-lg px-3 py-2.5" style={{ backgroundColor: 'var(--color-brand-light)', color: 'var(--color-sidebar-text)' }}>
            {email
              ? <>Ao finalizar, o convite vai para <strong>{email}</strong>, com o perfil Funcionário.</>
              : <span style={{ color: '#B45309' }}>Sem e-mail no cadastro: o convite não poderá ser enviado. Cadastre o e-mail em Dados cadastrais.</span>}
          </p>
        </div>
      </div>
    </div>
  )
}
