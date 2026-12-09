'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { salvarColunasAction, type ColunaInput } from '../actions'
import type { ServiceOrderStage } from '../queries'

interface Props {
  open: boolean
  onClose: () => void
  companyId: string
  stages: ServiceOrderStage[]
}

type Linha = ColunaInput & { chave: string }

export function ModalColunas({ open, onClose, companyId, stages }: Props) {
  const router = useRouter()
  const [linhas, setLinhas] = useState<Linha[]>([])
  const [removidas, setRemovidas] = useState<string[]>([])
  const [novaColuna, setNovaColuna] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setLinhas(stages.map((s) => ({ chave: s.id, id: s.id, nome: s.nome, ordem: s.ordem, is_conclusao: s.is_conclusao })))
    setRemovidas([])
    setNovaColuna('')
    setError('')
  }, [open, stages])

  function atualizar(chave: string, patch: Partial<Linha>) {
    setLinhas((prev) => prev.map((l) => (l.chave === chave ? { ...l, ...patch } : l)))
  }

  function mover(chave: string, direcao: -1 | 1) {
    setLinhas((prev) => {
      const ordenadas = [...prev].sort((a, b) => a.ordem - b.ordem)
      const idx = ordenadas.findIndex((l) => l.chave === chave)
      const destino = idx + direcao
      if (destino < 0 || destino >= ordenadas.length) return prev
      const [item] = ordenadas.splice(idx, 1)
      ordenadas.splice(destino, 0, item)
      return ordenadas.map((l, i) => ({ ...l, ordem: i + 1 }))
    })
  }

  function remover(chave: string) {
    const linha = linhas.find((l) => l.chave === chave)
    if (linha?.id) setRemovidas((prev) => [...prev, linha.id!])
    setLinhas((prev) => prev.filter((l) => l.chave !== chave).map((l, i) => ({ ...l, ordem: i + 1 })))
  }

  function adicionar() {
    if (!novaColuna.trim()) return
    setLinhas((prev) => [...prev, { chave: `nova-${Date.now()}`, nome: novaColuna.trim(), ordem: prev.length + 1, is_conclusao: false }])
    setNovaColuna('')
  }

  function marcarConclusao(chave: string) {
    setLinhas((prev) => prev.map((l) => ({ ...l, is_conclusao: l.chave === chave })))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const colunas: ColunaInput[] = linhas.map((l) => ({ id: l.id, nome: l.nome, ordem: l.ordem, is_conclusao: l.is_conclusao }))
    const r = await salvarColunasAction(companyId, colunas, removidas)

    setLoading(false)
    if ('error' in r) { setError(r.error ?? 'Erro ao salvar.'); return }
    router.refresh()
    onClose()
  }

  const ordenadas = [...linhas].sort((a, b) => a.ordem - b.ordem)

  return (
    <Modal open={open} onClose={onClose} title="Colunas do quadro" className="sm:max-w-md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
          Marque qual coluna representa a conclusão do trabalho — ao chegar nela, a ordem lança o recebimento e grava a data de conclusão.
        </p>

        <div className="flex flex-col gap-2">
          {ordenadas.map((l, idx) => (
            <div key={l.chave} className="flex items-center gap-2 p-2 rounded-lg" style={{ backgroundColor: 'var(--color-bg-surface)' }}>
              <div className="flex flex-col">
                <button type="button" onClick={() => mover(l.chave, -1)} disabled={idx === 0} className="text-xs leading-none disabled:opacity-30" style={{ color: 'var(--color-text-muted)' }}>▲</button>
                <button type="button" onClick={() => mover(l.chave, 1)} disabled={idx === ordenadas.length - 1} className="text-xs leading-none disabled:opacity-30" style={{ color: 'var(--color-text-muted)' }}>▼</button>
              </div>
              <input
                value={l.nome}
                onChange={(e) => atualizar(l.chave, { nome: e.target.value })}
                className="flex-1 min-w-0 px-2 py-1.5 rounded border text-sm"
                style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
              />
              <label className="flex items-center gap-1 text-xs whitespace-nowrap" style={{ color: 'var(--color-text-secondary)' }}>
                <input type="radio" name="conclusao" checked={l.is_conclusao} onChange={() => marcarConclusao(l.chave)} />
                Conclusão
              </label>
              <button type="button" onClick={() => remover(l.chave)} className="text-xs font-medium shrink-0" style={{ color: 'var(--color-error)' }}>✕</button>
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          <Input value={novaColuna} onChange={(e) => setNovaColuna(e.target.value)} placeholder="Nome da nova coluna" />
          <Button type="button" variant="ghost" onClick={adicionar}>+ Adicionar</Button>
        </div>

        {error && <p className="text-sm p-3 rounded-lg bg-red-50" style={{ color: 'var(--color-error)' }}>{error}</p>}

        <div className="flex gap-3 justify-end pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" loading={loading}>Salvar colunas</Button>
        </div>
      </form>
    </Modal>
  )
}
