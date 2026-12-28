'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { toast } from '@/lib/toast'
import { openCashSessionAction } from '../../frente-de-caixa/actions'

// Abrir caixa em página própria (Item 8 do Rodrigo, protótipo Operacional > Caixa): operador e valor
// inicial, com "Abrir caixa" e "Cancelar". Sem senha: quem chega aqui já está logado.

export function AbrirCaixaPage({ companyId, operadorPadrao }: { companyId: string; operadorPadrao: string }) {
  const router = useRouter()
  const [operador, setOperador] = useState(operadorPadrao)
  const [valorInicial, setValorInicial] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function abrir() {
    if (!operador.trim()) { toast.error('Informe o operador.'); return }
    const fd = new FormData()
    fd.set('operador', operador)
    fd.set('valor_inicial', valorInicial)
    setSalvando(true)
    const r = await openCashSessionAction(companyId, fd)
    setSalvando(false)
    if ('error' in r && r.error) { toast.error(r.error); return }
    toast('Caixa aberto.')
    router.push('/operacional/caixa')
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Caixa</h1>
        <Breadcrumb />
      </div>

      <div>
        <button
          type="button"
          onClick={() => router.push('/operacional/caixa')}
          className="inline-flex items-center gap-1 text-sm mb-2 hover:underline"
          style={{ color: 'var(--color-text-secondary)' }}
        >
          <Icon name="chevron-left" size={14} /> Voltar para <b>Caixa</b>
        </button>
        <h2 className="text-2xl font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>Abrir caixa</h2>
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
          O valor inicial é o dinheiro de troco que já está na gaveta. Ele não é receita.
        </p>
      </div>

      <form
        className="app-card p-6 flex flex-col gap-4"
        onSubmit={(e) => { e.preventDefault(); abrir() }}
      >
        <div className="grid gap-4 sm:grid-cols-2 max-w-xl">
          <Input id="cx-operador" label="Operador" value={operador} onChange={(e) => setOperador(e.target.value)} autoFocus={!operadorPadrao} />
          <Input
            id="cx-inicial"
            label="Valor inicial (R$)"
            hint="Deixe em branco se a gaveta começa vazia."
            value={valorInicial}
            onChange={(e) => setValorInicial(e.target.value)}
            placeholder="0,00"
            inputMode="decimal"
            autoFocus={!!operadorPadrao}
          />
        </div>
        <div className="flex flex-wrap gap-3 justify-end">
          <Button type="button" variant="secondary" onClick={() => router.push('/operacional/caixa')} disabled={salvando}>Cancelar</Button>
          <Button type="submit" loading={salvando}>Abrir caixa</Button>
        </div>
      </form>
    </div>
  )
}
