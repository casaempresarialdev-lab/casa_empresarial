'use client'

import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { enviarRespostaPublicaAction } from '@/app/(app)/paginas/actions'
import type { CampoCustomizado } from '@/lib/menu-customizado/types'

export function FormularioPublico({ token, empresa, campos }: { token: string; empresa: string; campos: CampoCustomizado[] }) {
  const [dados, setDados] = useState<Record<string, string>>({})
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(false)

  function set(campoId: string, valor: string) {
    setDados((d) => ({ ...d, [campoId]: valor }))
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErro(null)
    setEnviando(true)
    const r = await enviarRespostaPublicaAction(token, dados)
    setEnviando(false)
    if (r.error) { setErro(r.error); return }
    setEnviado(true)
  }

  if (enviado) {
    return (
      <div className="py-6 flex flex-col items-center text-center gap-3">
        <span className="w-14 h-14 rounded-full flex items-center justify-center" style={{ backgroundColor: '#DCFCE7', color: '#15803D' }}>
          <Icon name="check" size={28} />
        </span>
        <h3 className="text-lg font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>Resposta enviada</h3>
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Obrigado! A equipe da {empresa} recebeu sua resposta.</p>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {campos.map((campo) => {
        if (campo.tipo === 'l') {
          return (
            <div key={campo.id} className="flex flex-col gap-1">
              <label className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>{campo.nome}{campo.obrigatorio && ' *'}</label>
              <textarea
                value={dados[campo.id] ?? ''}
                onChange={(e) => set(campo.id, e.target.value)}
                rows={4}
                className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]"
                style={{ borderColor: 'var(--color-bg-surface)' }}
              />
            </div>
          )
        }
        if (campo.tipo === 'e') {
          return (
            <Select
              key={campo.id}
              label={`${campo.nome}${campo.obrigatorio ? ' *' : ''}`}
              value={dados[campo.id] ?? ''}
              onChange={(e) => set(campo.id, e.target.value)}
              placeholder="Selecione..."
              options={(campo.opcoes ?? []).map((o) => ({ value: o, label: o }))}
            />
          )
        }
        return (
          <Input
            key={campo.id}
            label={`${campo.nome}${campo.obrigatorio ? ' *' : ''}`}
            type={campo.tipo === 'd' ? 'date' : 'text'}
            inputMode={campo.tipo === 'n' || campo.tipo === 'm' ? 'decimal' : undefined}
            value={dados[campo.id] ?? ''}
            onChange={(e) => set(campo.id, e.target.value)}
            placeholder={campo.tipo === 'm' ? '0,00' : undefined}
          />
        )
      })}

      {erro && <p className="text-sm p-3 rounded-lg bg-red-50" style={{ color: 'var(--color-error)' }} role="alert">{erro}</p>}

      <Button type="submit" size="lg" loading={enviando}>Enviar</Button>
    </form>
  )
}
