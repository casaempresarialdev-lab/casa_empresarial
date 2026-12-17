'use client'

import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { toast } from '@/lib/toast'
import { ORIGENS_LEAD } from '@/lib/crm/types'
import { criarLeadAction, atualizarLeadAction } from '../actions'
import type { Lead } from '../queries'

interface Props {
  open: boolean
  onClose: () => void
  lead: Lead | null
  responsaveis: { id: string; nome: string }[]
  companyId: string
}

const labelSty = { color: 'var(--color-text-secondary)' }
const fieldCls = 'h-10 w-full rounded-lg border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]'
const fieldSty = { borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', backgroundColor: '#fff' }
const caixa = 'rounded-xl border p-4 flex flex-col gap-3'
const caixaSty = { borderColor: 'var(--color-bg-surface)' }

function tituloCaixa(icon: 'users' | 'megaphone' | 'chart', texto: string) {
  return (
    <p className="flex items-center gap-2 text-sm font-semibold" style={labelSty}>
      <span style={{ color: 'var(--color-brand)' }}><Icon name={icon} size={16} /></span>
      {texto}
    </p>
  )
}

export function ModalLead({ open, onClose, lead, responsaveis, companyId }: Props) {
  const router = useRouter()
  const isEditing = !!lead

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    const acao = isEditing ? atualizarLeadAction(lead!.id, companyId, formData) : criarLeadAction(companyId, formData)
    const r = await toast.promise(acao, {
      loading: 'Salvando lead…',
      success: isEditing ? 'Lead atualizado.' : 'Lead criado.',
      error: 'Não foi possível salvar o lead.',
    })
    if ('error' in r) return
    onClose()
    router.refresh()
  }

  return (
    <Modal open={open} onClose={onClose} title={isEditing ? 'Editar lead' : 'Novo lead'} className="sm:max-w-xl">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Dados */}
        <div className={caixa} style={caixaSty}>
          {tituloCaixa('users', 'Dados')}
          <Input label="Nome *" name="nome" defaultValue={lead?.nome} required />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Telefone" name="telefone" defaultValue={lead?.telefone ?? ''} />
            <Input label="E-mail" type="email" name="email" defaultValue={lead?.email ?? ''} />
          </div>
          <Input label="Empresa" name="empresa" defaultValue={lead?.empresa ?? ''} />
        </div>

        {/* Origem / campanha */}
        <div className={caixa} style={caixaSty}>
          {tituloCaixa('megaphone', 'Origem')}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium" style={labelSty}>Origem</label>
              <select name="origem" defaultValue={lead?.origem ?? ''} className={fieldCls} style={fieldSty}>
                <option value="">Não informada</option>
                {ORIGENS_LEAD.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <Input label="Campanha" name="campanha" defaultValue={lead?.campanha ?? ''} />
          </div>
        </div>

        {/* Acompanhamento */}
        <div className={caixa} style={caixaSty}>
          {tituloCaixa('chart', 'Acompanhamento')}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium" style={labelSty}>Responsável</label>
              <select name="responsavel_id" defaultValue={lead?.responsavel_id ?? ''} className={fieldCls} style={fieldSty}>
                <option value="">Sem responsável</option>
                {responsaveis.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}
              </select>
            </div>
            <Input label="Valor estimado (R$)" type="number" step="0.01" min="0" name="valor_estimado" defaultValue={lead?.valor_estimado ?? ''} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="lead-observacoes" className="text-sm font-medium" style={labelSty}>Observações</label>
            <textarea id="lead-observacoes" name="observacoes" rows={3} defaultValue={lead?.observacoes ?? ''} className="w-full rounded-lg border px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]" style={fieldSty} />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit">{isEditing ? 'Salvar' : 'Criar lead'}</Button>
        </div>
      </form>
    </Modal>
  )
}
