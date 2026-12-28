'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Input } from '@/components/ui/input'
import { toast } from '@/lib/toast'
import { ETAPA_LABEL_MAX, PREFIXO_PERSONALIZADA, type Etapa } from '@/lib/etapas-processo'
import { ETAPA_FINAL } from '../etapas'
import { salvarEtapasOrdensServicoAction } from '../../configuracoes/actions'

// "Nova coluna" do quadro (protótipo): cria uma etapa própria da empresa, que entra antes de
// Concluída. Grava pela mesma ação de Operacional › Configurações, onde a etapa pode depois ser
// renomeada, reordenada, desativada ou excluída.
export function NovaColunaPage({ companyId, etapas }: { companyId: string; etapas: Etapa[] }) {
  const router = useRouter()
  const [nome, setNome] = useState('')
  const [salvando, setSalvando] = useState(false)
  const voltar = () => router.push('/operacional/ordens-de-servico')

  async function adicionar(e: React.FormEvent) {
    e.preventDefault()
    const label = nome.trim()
    if (!label) { toast.error('Dê um nome à etapa.'); return }
    if (etapas.some((x) => x.label.toLocaleLowerCase('pt-BR') === label.toLocaleLowerCase('pt-BR'))) { toast.error('Já existe uma etapa com esse nome.'); return }

    const nova: Etapa = { key: `${PREFIXO_PERSONALIZADA}${crypto.randomUUID().slice(0, 8)}`, label, padrao: false, ativo: true }
    const iFinal = etapas.findIndex((x) => x.key === ETAPA_FINAL)
    const lista = iFinal < 0 ? [...etapas, nova] : [...etapas.slice(0, iFinal), nova, ...etapas.slice(iFinal)]

    setSalvando(true)
    const r = await salvarEtapasOrdensServicoAction(companyId, lista.map(({ key, label, ativo }) => ({ key, label, ativo })))
    setSalvando(false)
    if ('error' in r && r.error) { toast.error(r.error); return }
    toast(`Etapa "${label}" adicionada antes de Concluída.`)
    voltar()
    router.refresh()
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Ordens de Serviço</h1>
        <Breadcrumb current="Nova coluna" />
      </div>

      <div>
        <button type="button" onClick={voltar} className="inline-flex items-center gap-1 text-sm mb-2 hover:underline" style={{ color: 'var(--color-text-secondary)' }}>
          <Icon name="chevron-left" size={14} /> Voltar para <b>Ordens de Serviço</b>
        </button>
        <h2 className="text-2xl font-extrabold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>Nova coluna</h2>
      </div>

      <form onSubmit={adicionar} className="app-card p-6 flex flex-col gap-4" noValidate>
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
          A nova etapa entra antes de Concluída. É de controle interno: a ordem passa por ela com o botão Avançar, na página da ordem.
          Para renomear, mudar de posição ou excluir, use Operacional › Configurações.
        </p>
        <div className="max-w-[360px]">
          <Input id="nova-coluna-nome" label="Nome da etapa" value={nome} maxLength={ETAPA_LABEL_MAX} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Checklist de qualidade" />
        </div>
        <div className="flex gap-2">
          <Button type="submit" loading={salvando}>Adicionar</Button>
          <Button type="button" variant="secondary" onClick={voltar} disabled={salvando}>Cancelar</Button>
        </div>
      </form>
    </div>
  )
}
