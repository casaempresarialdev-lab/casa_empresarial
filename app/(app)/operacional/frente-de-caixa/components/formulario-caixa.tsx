'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { ActionMenu } from '@/components/ui/action-menu'
import { toast } from '@/lib/toast'
import { closeCashSessionAction, registrarMovimentoCaixaAction } from '../actions'

// Ações do caixa aberto no formato do protótipo: o menu "Caixa" (Saída de dinheiro, Entrada de
// dinheiro, Fechar caixa) abre um formulário na própria página, sem popup. Usado na página Caixa
// e na tela de venda.

export type AcaoCaixa = 'sangria' | 'suprimento' | 'fechar'

export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const TEXTO: Record<AcaoCaixa, { menu: string; cancelar: string }> = {
  sangria: { menu: 'Saída de dinheiro', cancelar: 'Cancelar saída de dinheiro' },
  suprimento: { menu: 'Entrada de dinheiro', cancelar: 'Cancelar entrada de dinheiro' },
  fechar: { menu: 'Fechar caixa', cancelar: 'Cancelar fechamento do caixa' },
}

export function MenuCaixa({ aberta, onEscolher }: { aberta: AcaoCaixa | null; onEscolher: (a: AcaoCaixa | null) => void }) {
  const item = (a: AcaoCaixa, icon: 'logout' | 'plus' | 'lock') => ({
    icon,
    label: aberta === a ? TEXTO[a].cancelar : TEXTO[a].menu,
    onClick: () => onEscolher(aberta === a ? null : a),
  })
  return (
    <ActionMenu
      label="Caixa"
      trigger={{
        text: 'Caixa',
        icon: 'wallet',
        className: 'inline-flex items-center gap-2 h-10 px-4 rounded-lg border text-sm font-semibold bg-white hover:bg-[var(--color-bg-surface)] transition-colors',
        style: { borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' },
      }}
      items={[item('sangria', 'logout'), item('suprimento', 'plus'), item('fechar', 'lock')]}
    />
  )
}

const num = (v: string) => {
  let t = v.trim()
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.')
  return t && /^\d+(\.\d+)?$/.test(t) ? parseFloat(t) : NaN
}

interface Props {
  acao: AcaoCaixa
  companyId: string
  /** Dinheiro que deveria estar na gaveta agora */
  esperado: number
  onCancelar: () => void
  /** Depois de registrar; no fechamento, recebe true */
  onConcluido: (fechou: boolean) => void
}

export function FormularioCaixa({ acao, companyId, esperado, onCancelar, onConcluido }: Props) {
  const router = useRouter()
  const [valor, setValor] = useState('')
  const [texto, setTexto] = useState(acao === 'sangria' ? 'Levar ao banco' : acao === 'suprimento' ? 'Troco' : '')
  const [salvando, setSalvando] = useState(false)

  const fechar = acao === 'fechar'
  const saida = acao === 'sangria'
  const contado = num(valor)
  const diferenca = fechar && isFinite(contado) ? parseFloat((contado - esperado).toFixed(2)) : null

  async function registrar() {
    const fd = new FormData()
    setSalvando(true)
    let r: { error?: string } | { success: boolean }
    if (fechar) {
      fd.set('contado', valor)
      fd.set('observacao', texto)
      r = await closeCashSessionAction(companyId, fd)
    } else {
      fd.set('valor', valor)
      fd.set('motivo', texto)
      r = await registrarMovimentoCaixaAction(companyId, acao, fd)
    }
    setSalvando(false)
    if ('error' in r && r.error) { toast.error(r.error); return }
    toast(fechar ? 'Caixa fechado.' : saida ? 'Saída de dinheiro registrada.' : 'Entrada de dinheiro registrada.')
    onConcluido(fechar)
    router.refresh()
  }

  return (
    <section className="app-card p-6 flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>
          {fechar ? 'Fechar caixa' : saida ? 'Saída de dinheiro' : 'Entrada de dinheiro'}
        </h2>
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
          {fechar ? (
            <>Conte o dinheiro da gaveta e informe o valor. O sistema esperava <b>{brl(esperado)}</b> (inicial + vendas em dinheiro + entradas de dinheiro − saídas de dinheiro). Se houver diferença, ela vira um lançamento no Financeiro.</>
          ) : (
            <>{saida ? 'Retirada de dinheiro da gaveta.' : 'Dinheiro colocado na gaveta que não veio de venda.'} Na gaveta agora: {brl(esperado)}.</>
          )}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 max-w-xl">
        <Input
          id="cx-valor"
          label={fechar ? 'Dinheiro contado (R$)' : 'Valor (R$)'}
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          placeholder="0,00"
          inputMode="decimal"
          autoFocus
        />
        <Input
          id="cx-texto"
          label={fechar ? 'Observação (opcional)' : 'Motivo'}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
      </div>

      {diferenca !== null && valor.trim() && (
        <p className="text-sm" style={{ color: diferenca === 0 ? 'var(--color-text-muted)' : diferenca > 0 ? '#1E8449' : '#C0392B' }}>
          {diferenca === 0
            ? 'Confere com o esperado.'
            : diferenca > 0
              ? `Sobra de ${brl(diferenca)}. Vira um recebimento no Financeiro.`
              : `Falta de ${brl(Math.abs(diferenca))}. Vira um pagamento no Financeiro.`}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <Button onClick={registrar} loading={salvando} disabled={!valor.trim() || (!fechar && !texto.trim())}>
          {fechar ? 'Fechar caixa' : saida ? 'Registrar saída de dinheiro' : 'Registrar entrada de dinheiro'}
        </Button>
        <Button variant="secondary" onClick={onCancelar} disabled={salvando}>Cancelar</Button>
      </div>
    </section>
  )
}
