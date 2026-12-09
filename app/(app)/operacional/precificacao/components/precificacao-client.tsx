'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { SummaryCard } from '@/components/modules/dashboard/summary-card'
import { AddButton } from '@/components/ui/add-button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Tabs } from '@/components/ui/form-steps'
import { ListEmpty, ListItem } from '@/components/ui/list-item'
import { toast } from '@/lib/toast'
import { inativarExternalCostAction, reativarExternalCostAction } from '../actions'
import type { ExternalCost, ProdutoPrecificavel, RecipeItem } from '../queries'
import { ModalCusto } from './modal-custo'
import { ModalReceita } from './modal-receita'

function Selo({ texto, fundo, cor }: { texto: string; fundo: string; cor: string }) {
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap" style={{ backgroundColor: fundo, color: cor }}>{texto}</span>
}

function formatBRL(v: number | null) {
  if (v === null) return '—'
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

const UNIDADE_LABEL: Record<ExternalCost['unidade'], string> = {
  litro: 'litro', quilo: 'quilo', hora: 'hora', mes: 'mês', km: 'km', botijao: 'botijão', unidade: 'unidade',
}

interface Props {
  produtos: ProdutoPrecificavel[]
  custosExternos: ExternalCost[]
  receitaItems: RecipeItem[]
  companyId: string
}

// Calculadora de preço: receita (insumos do estoque + custos externos) → preço sugerido, seção 15 do doc da Carol
export function PrecificacaoClient({ produtos, custosExternos, receitaItems, companyId }: Props) {
  const router = useRouter()
  const [aba, setAba] = useState(0)
  const [produtoSelecionado, setProdutoSelecionado] = useState<ProdutoPrecificavel | null>(null)
  const [custoEditando, setCustoEditando] = useState<ExternalCost | null>(null)
  const [modalCustoOpen, setModalCustoOpen] = useState(false)
  const [inativar, setInativar] = useState<ExternalCost | null>(null)
  const [processando, setProcessando] = useState(false)

  const comReceita = produtos.filter((p) => receitaItems.some((r) => r.product_id === p.id)).length
  const custosAtivos = custosExternos.filter((c) => c.ativo).length

  function usosDoCustos(custoId: string) {
    return receitaItems.filter((r) => r.ingrediente_custo_id === custoId).length
  }

  function abrirNovoCusto() { setCustoEditando(null); setModalCustoOpen(true) }
  function abrirEdicaoCusto(c: ExternalCost) { setCustoEditando(c); setModalCustoOpen(true) }

  async function confirmarInativar() {
    if (!inativar) return
    setProcessando(true)
    const r = await toast.promise(
      inativar.ativo ? inativarExternalCostAction(companyId, inativar.id) : reativarExternalCostAction(companyId, inativar.id),
      {
        loading: inativar.ativo ? 'Inativando...' : 'Reativando...',
        success: inativar.ativo ? `${inativar.nome} inativado.` : `${inativar.nome} reativado.`,
        error: 'Não foi possível atualizar o custo.',
      }
    )
    setProcessando(false)
    setInativar(null)
    if (!('error' in r)) router.refresh()
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Precificação</h1>
        <Breadcrumb />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <SummaryCard icon="briefcase" title="Itens no catálogo" value={produtos.length} caption="produtos e serviços ativos" />
        <SummaryCard icon="check" title="Com receita de custo" value={comReceita} caption="já têm receita cadastrada" delay={60} />
        <SummaryCard icon="wallet" title="Custos externos ativos" value={custosAtivos} caption="gás, aluguel, gasolina..." delay={120} />
      </div>

      <Tabs labels={['Precificação', 'Custos externos']} step={aba} onSelect={setAba} />

      {aba === 0 && (
        <div className="app-card p-5 flex flex-col gap-4">
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
            Clique em um item para montar a receita de custo e calcular o preço sugerido.
          </p>
          <ul className="flex flex-col gap-3">
            {produtos.length === 0 && <ListEmpty>Nenhum produto ou serviço ativo cadastrado ainda.</ListEmpty>}
            {produtos.map((p) => {
              const temReceita = receitaItems.some((r) => r.product_id === p.id)
              return (
                <ListItem
                  key={p.id}
                  icon={p.tipo === 'produto' ? 'briefcase' : 'file'}
                  title={p.nome}
                  subtitle={`Custo atual: ${formatBRL(p.preco_custo)} · Venda atual: ${formatBRL(p.preco_venda)}`}
                  onClick={() => setProdutoSelecionado(p)}
                  actionsLabel={p.nome}
                  actions={[]}
                  aside={temReceita ? <Selo texto="Com receita" fundo="#DCFCE7" cor="#15803D" /> : <Selo texto="Sem receita" fundo="#F1F1F1" cor="#6B7280" />}
                />
              )
            })}
          </ul>
        </div>
      )}

      {aba === 1 && (
        <div className="app-card p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
              Gastos que não são produto nem estoque — entram como ingrediente nas receitas de custo.
            </p>
            <AddButton onClick={abrirNovoCusto} label="Novo custo" />
          </div>

          <ul className="flex flex-col gap-3">
            {custosExternos.length === 0 && <ListEmpty>Nenhum custo externo cadastrado ainda.</ListEmpty>}
            {custosExternos.map((c) => {
              const usos = usosDoCustos(c.id)
              return (
                <ListItem
                  key={c.id}
                  icon="wallet"
                  title={c.nome}
                  subtitle={[`${formatBRL(c.valor_unitario)}/${UNIDADE_LABEL[c.unidade]}`, usos > 0 ? `usado em ${usos} receita${usos === 1 ? '' : 's'}` : 'não usado em nenhuma receita', c.descricao].filter(Boolean).join(' · ')}
                  onClick={() => abrirEdicaoCusto(c)}
                  actionsLabel={c.nome}
                  actions={[
                    { icon: 'pencil', label: 'Editar', onClick: () => abrirEdicaoCusto(c) },
                    { icon: c.ativo ? 'eye-off' : 'eye', label: c.ativo ? 'Inativar' : 'Reativar', onClick: () => setInativar(c) },
                  ]}
                  aside={!c.ativo ? <Selo texto="Inativo" fundo="#F1F1F1" cor="#6B7280" /> : undefined}
                />
              )
            })}
          </ul>
        </div>
      )}

      <ModalReceita
        open={!!produtoSelecionado}
        onClose={() => setProdutoSelecionado(null)}
        companyId={companyId}
        produto={produtoSelecionado}
        produtos={produtos}
        custosExternos={custosExternos}
        recipeItems={receitaItems}
      />

      <ModalCusto open={modalCustoOpen} onClose={() => setModalCustoOpen(false)} companyId={companyId} custo={custoEditando} />

      <ConfirmDialog
        open={!!inativar}
        onClose={() => { if (!processando) setInativar(null) }}
        onConfirm={confirmarInativar}
        loading={processando}
        title={inativar?.ativo ? 'Inativar custo externo' : 'Reativar custo externo'}
        confirmLabel={inativar?.ativo ? 'Inativar' : 'Reativar'}
        message={<p>{inativar?.ativo ? <>Inativar <strong>{inativar?.nome}</strong>? Ele deixa de aparecer em receitas novas, mas receitas que já o usam continuam funcionando.</> : <>Reativar <strong>{inativar?.nome}</strong>?</>}</p>}
      />
    </>
  )
}
