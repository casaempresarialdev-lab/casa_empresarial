'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { AddButton } from '@/components/ui/add-button'
import { ListItem, ListEmpty } from '@/components/ui/list-item'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { toast } from '@/lib/toast'
import { excluirRegistroAction, gerarLinkPublicoAction, removerLinkPublicoAction } from '../../actions'
import type { CustomPage, CustomPageRecord } from '../../queries'
import type { ConfigForm, TipoCampo } from '@/lib/menu-customizado/types'
import { ModalRegistro } from './modal-registro'

function formatarValor(valor: string | undefined, tipo: TipoCampo) {
  if (!valor) return '—'
  if (tipo === 'm') return `R$ ${valor}`
  return valor
}

interface Props {
  pagina: CustomPage
  companyId: string
  config: ConfigForm
  registros: CustomPageRecord[]
}

export function FormView({ pagina, companyId, config, registros }: Props) {
  const router = useRouter()
  const [criando, setCriando] = useState(false)
  const [excluindo, setExcluindo] = useState<CustomPageRecord | null>(null)
  const [processando, setProcessando] = useState(false)
  const [gerandoLink, setGerandoLink] = useState(false)

  const campos = config.campos ?? []
  const campoTitulo = campos[0]
  const camposResto = campos.slice(1)
  const linkPublico = pagina.link_publico_token ? `${typeof window !== 'undefined' ? window.location.origin : ''}/formulario/${pagina.link_publico_token}` : null

  async function confirmarExclusao() {
    if (!excluindo) return
    setProcessando(true)
    const r = await excluirRegistroAction(excluindo.id, companyId)
    setProcessando(false)
    if (r.error) { toast.error(r.error); return }
    toast('Resposta excluída.')
    setExcluindo(null)
    router.refresh()
  }

  async function gerarLink() {
    setGerandoLink(true)
    const r = await gerarLinkPublicoAction(pagina.id, companyId)
    setGerandoLink(false)
    if (r.error) { toast.error(r.error); return }
    toast('Link público criado.')
    router.refresh()
  }

  async function removerLink() {
    setGerandoLink(true)
    const r = await removerLinkPublicoAction(pagina.id, companyId)
    setGerandoLink(false)
    if (r.error) { toast.error(r.error); return }
    toast('Link público removido.')
    router.refresh()
  }

  function copiarLink() {
    if (!linkPublico) return
    navigator.clipboard.writeText(linkPublico)
    toast('Link copiado.')
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="app-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Icon name="external" size={18} />
          <div className="min-w-0">
            <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>Link público</p>
            <p className="text-xs truncate" style={{ color: 'var(--color-text-muted)' }}>
              {linkPublico ?? 'Nenhum link ativo — quem não usa o sistema não pode responder.'}
            </p>
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          {linkPublico ? (
            <>
              <Button type="button" variant="secondary" size="sm" onClick={copiarLink}>Copiar link</Button>
              <Button type="button" variant="danger" size="sm" onClick={removerLink} loading={gerandoLink}>Remover link</Button>
            </>
          ) : (
            <Button type="button" variant="secondary" size="sm" onClick={gerarLink} loading={gerandoLink}>Gerar link público</Button>
          )}
        </div>
      </div>

      <div className="flex justify-end">
        <AddButton onClick={() => setCriando(true)} label={`Adicionar ${config.nomeSingular.toLowerCase()}`} />
      </div>

      <ul className="flex flex-col gap-2">
        {registros.length === 0 && <ListEmpty>Nenhuma resposta ainda.</ListEmpty>}
        {registros.map((reg) => (
          <ListItem
            key={reg.id}
            title={campoTitulo ? formatarValor(reg.dados[campoTitulo.id], campoTitulo.tipo) : reg.id}
            subtitle={camposResto.length > 0 ? camposResto.map((c) => `${c.nome}: ${formatarValor(reg.dados[c.id], c.tipo)}`).join(' · ') : undefined}
            aside={reg.via === 'link' ? <span className="text-xs rounded-full px-2 py-0.5 bg-gray-100" style={{ color: 'var(--color-text-muted)' }}>via link</span> : undefined}
            actionsLabel={config.nomeSingular}
            actions={[{ icon: 'trash', label: 'Excluir', onClick: () => setExcluindo(reg), tone: 'danger' }]}
          />
        ))}
      </ul>

      <ModalRegistro
        open={criando}
        onClose={() => setCriando(false)}
        pageId={pagina.id}
        companyId={companyId}
        nomeSingular={config.nomeSingular}
        campos={campos}
      />
      <ConfirmDialog
        open={!!excluindo}
        onClose={() => setExcluindo(null)}
        onConfirm={confirmarExclusao}
        title="Excluir resposta"
        message="Tem certeza que deseja excluir esta resposta?"
        confirmLabel="Excluir"
        loading={processando}
      />
    </div>
  )
}
