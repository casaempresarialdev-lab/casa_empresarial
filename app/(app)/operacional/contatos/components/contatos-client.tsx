'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { AddButton } from '@/components/ui/add-button'
import { ActionMenu } from '@/components/ui/action-menu'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { FilterResult, FilterSelect, SearchField } from '@/components/ui/filter-select'
import { Icon } from '@/components/ui/icon'
import { TABLE_HEAD_STYLE, TABLE_WRAPPER_CLASS, TH_CLASS, ROW_CLASS, ROW_STYLE } from '@/components/ui/table-styles'
import { toast } from '@/lib/toast'
import { deleteContactAction } from '../actions'
import type { Contact } from '../queries'
import { PAPEL_SELO, SeloContato, docMask } from './contato-ui'

const FILTRO_TIPO = [
  { value: 'todos', label: 'Todos' },
  { value: 'PF', label: 'Pessoa Física' },
  { value: 'PJ', label: 'Pessoa Jurídica' },
]
const FILTRO_PAPEL = [
  { value: 'todos', label: 'Clientes e Fornecedores' },
  { value: 'cliente', label: 'Clientes' },
  { value: 'fornecedor', label: 'Fornecedores' },
  { value: 'ambos', label: 'Cliente e Fornecedor' },
]

type Coluna = 'nome' | 'doc' | 'papel'

interface Props {
  contacts: Contact[]
}

// Clientes e fornecedores, usados nos Pedidos de Compra/Venda e nos lançamentos do Fluxo de Caixa.
// Protótipo: tabela com Contato, CPF ou CNPJ e Telefone; a linha abre a página do contato.
export function ContatosClient({ contacts }: Props) {
  const router = useRouter()
  const [excluir, setExcluir] = useState<Contact | null>(null)
  const [excluindo, setExcluindo] = useState(false)
  const [busca, setBusca] = useState('')
  const [filtroTipo, setFiltroTipo] = useState('todos')
  const [filtroPapel, setFiltroPapel] = useState('todos')
  const [ordem, setOrdem] = useState<{ col: Coluna; asc: boolean }>({ col: 'nome', asc: true })

  const q = busca.trim().toLowerCase()
  const qDig = q.replace(/\D/g, '')
  const filtrados = contacts
    .filter((c) => filtroTipo === 'todos' || c.tipo === filtroTipo)
    .filter((c) => filtroPapel === 'todos' || c.papel === filtroPapel)
    .filter((c) => !q
      || c.nome.toLowerCase().includes(q)
      || (c.nome_fantasia ?? '').toLowerCase().includes(q)
      || (c.email ?? '').toLowerCase().includes(q)
      || (c.telefone ?? '').includes(q)
      || (!!qDig && (c.cpf_cnpj ?? '').includes(qDig)))

  const chave = (c: Contact) => ordem.col === 'nome' ? c.nome.toLowerCase() : ordem.col === 'doc' ? (c.cpf_cnpj ?? '') : PAPEL_SELO[c.papel].texto
  const visiveis = [...filtrados].sort((a, b) => {
    const A = chave(a), B = chave(b)
    return (A > B ? 1 : A < B ? -1 : 0) * (ordem.asc ? 1 : -1)
  })

  function ordenar(col: Coluna) {
    setOrdem((o) => ({ col, asc: o.col === col ? !o.asc : true }))
  }

  const abrir = (c: Contact) => router.push(`/operacional/contatos/${c.id}`)

  async function confirmarExclusao() {
    if (!excluir) return
    setExcluindo(true)
    const r = await toast.promise(deleteContactAction(excluir.id), {
      loading: `Excluindo ${excluir.nome}…`,
      success: `${excluir.nome} excluído.`,
      error: 'Não foi possível excluir o contato.',
    })
    setExcluindo(false)
    setExcluir(null)
    if (!('error' in r)) router.refresh()
  }

  function Th({ col, children }: { col: Coluna; children: React.ReactNode }) {
    const ativo = ordem.col === col
    return (
      <th className={TH_CLASS} aria-sort={ativo ? (ordem.asc ? 'ascending' : 'descending') : 'none'}>
        <button type="button" onClick={() => ordenar(col)} className="inline-flex items-center gap-1 cursor-pointer hover:text-[var(--color-brand)]">
          {children}
          <span aria-hidden="true" style={{ opacity: ativo ? 1 : 0.4 }}>{ativo && !ordem.asc ? '▼' : '▲'}</span>
        </button>
      </th>
    )
  }

  const filtrando = !!busca || filtroTipo !== 'todos' || filtroPapel !== 'todos'

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Contatos</h1>
        <Breadcrumb />
      </div>

      <div className="app-card p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
            {contacts.length} {contacts.length === 1 ? 'contato' : 'contatos'}
          </p>
          <AddButton onClick={() => router.push('/operacional/contatos/novo')} label="Novo contato" />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SearchField value={busca} onChange={setBusca} placeholder="Pesquisar por nome, CPF/CNPJ, e-mail ou telefone..." />
          <FilterSelect value={filtroTipo} onChange={setFiltroTipo} label="Filtrar por tipo" options={FILTRO_TIPO} />
          <FilterSelect value={filtroPapel} onChange={setFiltroPapel} label="Filtrar por papel" options={FILTRO_PAPEL} />
          {filtrando && (
            <FilterResult total={visiveis.length} onClear={() => { setBusca(''); setFiltroTipo('todos'); setFiltroPapel('todos') }} />
          )}
        </div>

        {visiveis.length === 0 ? (
          <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm" style={{ borderColor: 'var(--color-card-border)', color: 'var(--color-text-muted)' }}>
            {contacts.length === 0 ? 'Cadastre clientes e fornecedores em um só lugar.' : 'Nenhum contato encontrado.'}
          </p>
        ) : (
          <div className={TABLE_WRAPPER_CLASS}>
            <table className="w-full text-sm">
              <thead style={TABLE_HEAD_STYLE}>
                <tr>
                  <Th col="nome">Contato</Th>
                  <Th col="doc">CPF ou CNPJ</Th>
                  <th className={TH_CLASS}>Telefone</th>
                  <Th col="papel">Papel</Th>
                  <th className={TH_CLASS}><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((c) => (
                  <tr key={c.id} className={`${ROW_CLASS} cursor-pointer`} style={ROW_STYLE} onClick={() => abrir(c)}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3 min-w-[220px]">
                        {c.foto_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={c.foto_url} alt="" className="w-9 h-9 rounded-full object-cover shrink-0" />
                        ) : (
                          <span className="w-9 h-9 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: 'var(--color-brand-light)', color: 'var(--color-brand)' }}>
                            <Icon name={c.tipo === 'PJ' ? 'briefcase' : 'user'} size={16} />
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold truncate" style={{ color: 'var(--color-text-primary)' }}>{c.nome}</p>
                          <p className="text-xs truncate" style={{ color: 'var(--color-text-muted)' }}>{c.email || 'sem e-mail'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{docMask(c.cpf_cnpj, c.tipo) ?? '—'}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{c.telefone || c.whatsapp || '—'}</td>
                    <td className="px-4 py-3"><SeloContato {...PAPEL_SELO[c.papel]} /></td>
                    <td className="px-2 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <ActionMenu
                        label={`Ações de ${c.nome}`}
                        items={[
                          { icon: 'eye', label: 'Visualizar', onClick: () => abrir(c) },
                          { icon: 'pencil', label: 'Editar', onClick: () => router.push(`/operacional/contatos/${c.id}/editar`) },
                          { icon: 'trash', label: 'Excluir', tone: 'danger', onClick: () => setExcluir(c) },
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!excluir}
        onClose={() => { if (!excluindo) setExcluir(null) }}
        onConfirm={confirmarExclusao}
        loading={excluindo}
        title="Excluir contato"
        confirmLabel="Excluir"
        message={<p>Excluir <strong>{excluir?.nome}</strong>? Pedidos e lançamentos que já usam este contato não são apagados.</p>}
      />
    </>
  )
}
