'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { SummaryCard } from '@/components/modules/dashboard/summary-card'
import { AddButton } from '@/components/ui/add-button'
import { StatusBadge } from '@/components/ui/badge'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { FilterResult, FilterSelect, SearchField } from '@/components/ui/filter-select'
import { Tabs } from '@/components/ui/form-steps'
import { ListEmpty, ListItem } from '@/components/ui/list-item'
import { toast } from '@/lib/toast'
import { descricaoDesconto } from '@/lib/beneficios-calculo'
import { SeletorMes, SeloFolha, rotuloMes } from '@/components/ui/seletor-mes'
import { iniciais } from '../../funcionarios/components/ficha/ficha-config'
import { deleteBenefitAction } from '../actions'
import { ModalBeneficio } from './modal-beneficio'
import type { CompanyBenefit } from '../queries'
import type { CustoPessoaMes, CustosDoMes } from '../../folha-de-pagamento/queries-custos'

interface Props {
  companyId: string
  benefits: CompanyBenefit[]
  /** Benefícios de cada pessoa no mês escolhido, do cálculo da Folha */
  custos: CustosDoMes
  photoUrls: Record<string, string>
}

const moeda = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

/** Desconto do colaborador no mês, somando os benefícios */
const descontoDe = (p: CustoPessoaMes) => p.beneficios.reduce((s, b) => s + b.desconto, 0)

function Selo({ children }: { children: React.ReactNode }) {
  return (
    <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap" style={{ backgroundColor: 'var(--color-brand-light)', color: 'var(--color-brand)' }}>
      {children}
    </span>
  )
}

function Avatar({ src, nome }: { src?: string; nome: string }) {
  return (
    <span className="w-10 h-10 rounded-full overflow-hidden flex items-center justify-center shrink-0 text-sm font-bold" style={{ backgroundColor: 'var(--color-brand-light)', color: 'var(--color-brand)' }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt={nome} className="w-full h-full object-cover" /> : iniciais(nome)}
    </span>
  )
}

/** Valor de um benefício para a pessoa no mês (pelos dias trabalhados); null quando ela não recebe */
function valorDoBeneficio(p: CustoPessoaMes, nome: string) {
  const doNome = p.beneficios.filter((b) => b.nome === nome)
  return doNome.length ? doNome.reduce((s, b) => s + b.oferecido, 0) : null
}

/** Coluna com rótulo em cima, no padrão da tela de Encargos */
function Valor({ rotulo, valor, desconto }: { rotulo: string; valor: number | null; desconto?: boolean }) {
  const vazio = !valor
  return (
    <span className="text-right min-w-0">
      <span className="block text-[11px] truncate" style={{ color: 'var(--color-text-muted)' }} title={rotulo}>{rotulo}</span>
      <span className="block text-sm font-semibold tabular-nums whitespace-nowrap" style={{ color: vazio ? 'var(--color-text-muted)' : desconto ? '#B91C1C' : 'var(--color-text-primary)' }}>
        {vazio ? '—' : `${desconto ? '− ' : ''}${moeda(valor)}`}
      </span>
    </span>
  )
}

// Benefícios: o que cada funcionário recebe e o catálogo da empresa. Ações dentro da caixa, como nas demais telas.
export function BeneficiosClient({ companyId, benefits, custos, photoUrls }: Props) {
  const pessoas = custos.pessoas
  const router = useRouter()
  const [aba, setAba] = useState(0)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<CompanyBenefit | null>(null)
  const [excluir, setExcluir] = useState<CompanyBenefit | null>(null)
  const [excluindo, setExcluindo] = useState(false)

  // Filtros de cada aba
  const [beneficioFiltro, setBeneficioFiltro] = useState('todos')
  const [buscaFuncionario, setBuscaFuncionario] = useState('')
  const [statusFiltro, setStatusFiltro] = useState('todos')
  const [buscaCatalogo, setBuscaCatalogo] = useState('')

  const ativos = benefits.filter((b) => b.ativo)
  // Colunas: os benefícios ativos do catálogo e, num mês passado, os que ainda aparecem na folha dele
  const colunas = [...new Set([...ativos.map((b) => b.nome), ...pessoas.flatMap((p) => p.beneficios.map((b) => b.nome))])]
  const geral = {
    custo: pessoas.reduce((s, p) => s + p.custoBeneficios, 0),
    descontado: pessoas.reduce((s, p) => s + descontoDe(p), 0),
  }

  const qFuncionario = buscaFuncionario.toLowerCase()
  const funcionariosVisiveis = pessoas
    .filter((e) => beneficioFiltro === 'todos' || valorDoBeneficio(e, beneficioFiltro) !== null)
    .filter((e) => !qFuncionario || e.nome.toLowerCase().includes(qFuncionario) || (e.cargo ?? '').toLowerCase().includes(qFuncionario))

  const qCatalogo = buscaCatalogo.toLowerCase()
  const catalogoVisivel = benefits
    .filter((b) => statusFiltro === 'todos' || b.ativo === (statusFiltro === 'ativos'))
    .filter((b) => !qCatalogo || b.nome.toLowerCase().includes(qCatalogo))

  const abrirNovo = () => { setEditing(null); setModalOpen(true) }
  const abrirEdicao = (b: CompanyBenefit) => { setEditing(b); setModalOpen(true) }

  async function confirmarExclusao() {
    const b = excluir
    if (!b) return
    setExcluindo(true)
    const r = await toast.promise(deleteBenefitAction(b.id), {
      loading: `Excluindo ${b.nome}…`,
      success: `Benefício ${b.nome} excluído.`,
      error: 'Não foi possível excluir o benefício.',
    })
    setExcluindo(false)
    setExcluir(null)
    if (!('error' in r)) router.refresh()
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Benefícios</h1>
        <Breadcrumb />
      </div>

      <Tabs labels={['Por funcionário', 'Catálogo']} step={aba} onSelect={setAba} />

      {/* Quanto a empresa gasta com cada benefício, o desconto e o total (todos os ativos, sem os filtros da lista) */}
      {aba === 0 && colunas.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4 mb-6">
          {colunas.map((nome, i) => {
            const quem = pessoas.filter((p) => valorDoBeneficio(p, nome) !== null)
            return (
              <SummaryCard
                key={nome}
                icon="wallet"
                title={nome}
                value={moeda(quem.reduce((s, p) => s + (valorDoBeneficio(p, nome) ?? 0), 0))}
                caption={`${rotuloMes(custos.mesAno)} · ${plural(quem.length, 'pessoa', 'pessoas')}`}
                delay={i * 60}
              />
            )
          })}
          <SummaryCard icon="file" title="Desconto dos colaboradores" value={moeda(geral.descontado)} caption={`${rotuloMes(custos.mesAno)} · sai do salário`} delay={colunas.length * 60} />
          <SummaryCard icon="dollar" title="Custo da empresa" value={moeda(geral.custo)} caption={`${rotuloMes(custos.mesAno)} · ${plural(pessoas.length, 'pessoa na folha', 'pessoas na folha')}`} delay={(colunas.length + 1) * 60} />
        </div>
      )}

      {/* Por funcionário */}
      <div className={aba === 0 ? 'app-card p-5 flex flex-col gap-4' : 'hidden'}>
        <SeletorMes mesAno={custos.mesAno}><SeloFolha fechada={custos.fechada} /></SeletorMes>

        <div className="flex flex-wrap items-center gap-2">
          <FilterSelect
            value={beneficioFiltro}
            onChange={setBeneficioFiltro}
            label="Filtrar por benefício"
            options={[{ value: 'todos', label: 'Todos os benefícios' }, ...colunas.map((nome) => ({ value: nome, label: nome }))]}
          />
          <SearchField value={buscaFuncionario} onChange={setBuscaFuncionario} placeholder="Pesquisar por nome ou cargo..." />
          {(beneficioFiltro !== 'todos' || buscaFuncionario) && (
            <FilterResult total={funcionariosVisiveis.length} onClear={() => { setBeneficioFiltro('todos'); setBuscaFuncionario('') }} />
          )}
        </div>

        <ul className="flex flex-col gap-3">
          {colunas.length === 0
            ? <ListEmpty>Cadastre benefícios na aba Catálogo para vê-los aqui.</ListEmpty>
            : funcionariosVisiveis.length === 0 && <ListEmpty>{pessoas.length === 0 ? 'Ninguém na folha deste mês.' : 'Nenhum funcionário encontrado.'}</ListEmpty>}
          {colunas.length > 0 && funcionariosVisiveis.map((e) => {
            const totais = { descontado: descontoDe(e), custo: e.custoBeneficios }
            const valores = colunas.map((nome) => valorDoBeneficio(e, nome))
            const abrirFicha = () => router.push(`/pessoas/funcionarios/${e.id}?aba=beneficios`)
            return (
              <ListItem
                key={e.id}
                media={<Avatar src={photoUrls[e.id]} nome={e.nome} />}
                title={e.nome}
                subtitle={
                  <>
                    {/* Telas menores: os valores em texto; nas largas, em colunas */}
                    <span className="xl:hidden">
                      {[...colunas.flatMap((nome, i) => (valores[i] ? [`${nome} ${moeda(valores[i])}`] : [])),totais.descontado > 0 && `Desconto ${moeda(totais.descontado)}`].filter(Boolean).join(' · ') || 'Sem benefícios'}
                    </span>
                    <span className="hidden xl:inline">{e.cargo ?? 'Sem cargo informado'}</span>
                  </>
                }
                aside={
                  <>
                    <span className="hidden xl:grid gap-4" style={{ gridTemplateColumns: `repeat(${colunas.length + 1}, 7rem)` }}>
                      {colunas.map((nome, i) => <Valor key={nome} rotulo={nome} valor={valores[i]} />)}
                      <Valor rotulo="Desconto" valor={totais.descontado} desconto />
                    </span>
                    <span className="xl:w-28 text-right">
                      <span className="block text-[11px]" style={{ color: 'var(--color-text-muted)' }}>Total</span>
                      <span className="block font-bold tabular-nums whitespace-nowrap" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>{moeda(totais.custo)}</span>
                    </span>
                  </>
                }
                onClick={abrirFicha}
                actionsLabel={e.nome}
                actions={[{ icon: 'eye', label: 'Ver benefícios na ficha', onClick: abrirFicha }]}
              />
            )
          })}
        </ul>

        <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
          Total = benefícios menos o desconto dos colaboradores (custo da empresa). Mesmo cálculo da Folha de Pagamento do mês: benefício por dia conta os dias trabalhados.
          {custos.fechada ? ' Folha fechada: valores do fechamento.' : ' Folha aberta: estimativa com a equipe e o ponto de agora.'}
        </p>
      </div>

      {/* Catálogo */}
      <div className={aba === 1 ? 'app-card p-5 flex flex-col gap-4' : 'hidden'}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm" style={{ color: 'var(--color-sidebar-text)' }}>
            <span className="font-semibold">{plural(ativos.length, 'benefício ativo', 'benefícios ativos')}</span>
            {benefits.length > ativos.length && <span style={{ color: 'var(--color-text-muted)' }}> · {plural(benefits.length - ativos.length, 'inativo', 'inativos')}</span>}
          </p>
          <AddButton onClick={abrirNovo} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <FilterSelect
            value={statusFiltro}
            onChange={setStatusFiltro}
            label="Filtrar por status"
            options={[{ value: 'todos', label: 'Todos os status' }, { value: 'ativos', label: 'Ativos' }, { value: 'inativos', label: 'Inativos' }]}
          />
          <SearchField value={buscaCatalogo} onChange={setBuscaCatalogo} placeholder="Pesquisar benefício..." />
          {(statusFiltro !== 'todos' || buscaCatalogo) && (
            <FilterResult total={catalogoVisivel.length} onClear={() => { setStatusFiltro('todos'); setBuscaCatalogo('') }} />
          )}
        </div>

        <ul className="flex flex-col gap-3">
          {catalogoVisivel.length === 0 && <ListEmpty>{benefits.length === 0 ? 'Nenhum benefício cadastrado.' : 'Nenhum benefício encontrado.'}</ListEmpty>}
          {catalogoVisivel.map((b) => (
            <div key={b.id} style={{ opacity: b.ativo ? 1 : 0.55 }}>
              <ListItem
                icon="wallet"
                title={b.nome}
                subtitle={`${moeda(b.valor)}${b.por_dia_trabalhado ? ' por dia' : ' por mês'} · ${descricaoDesconto(b)}`}
                aside={
                  <>
                    <Selo>{b.por_dia_trabalhado ? 'Por dia' : 'Mensal fixo'}</Selo>
                    <StatusBadge status={b.ativo ? 'active' : 'inactive'} />
                  </>
                }
                onClick={() => abrirEdicao(b)}
                actionsLabel={b.nome}
                actions={[
                  { icon: 'pencil', label: 'Editar', onClick: () => abrirEdicao(b) },
                  { icon: 'trash', label: 'Excluir', tone: 'danger', onClick: () => setExcluir(b) },
                ]}
              />
            </div>
          ))}
        </ul>
      </div>

      <ModalBeneficio open={modalOpen} onClose={() => setModalOpen(false)} companyId={companyId} benefit={editing} />

      <ConfirmDialog
        open={!!excluir}
        onClose={() => { if (!excluindo) setExcluir(null) }}
        onConfirm={confirmarExclusao}
        loading={excluindo}
        title="Excluir benefício"
        message={<p>Excluir <strong>{excluir?.nome}</strong>? Os vínculos com funcionários também são removidos.</p>}
      />
    </>
  )
}
