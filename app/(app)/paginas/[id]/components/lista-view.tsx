'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { AddButton } from '@/components/ui/add-button'
import { ListItem, ListEmpty } from '@/components/ui/list-item'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { toast } from '@/lib/toast'
import { excluirRegistroAction } from '../../actions'
import type { CustomPage, CustomPageRecord } from '../../queries'
import type { ConfigLista, TipoCampo } from '@/lib/menu-customizado/types'
import { ModalRegistro } from './modal-registro'

function formatarValor(valor: string | undefined, tipo: TipoCampo) {
  if (!valor) return '—'
  if (tipo === 'm') return `R$ ${valor}`
  if (tipo === 'd') {
    const [ano, mes, dia] = valor.split('-')
    if (ano && mes && dia) return `${dia}/${mes}/${ano}`
  }
  return valor
}

interface Props {
  pagina: CustomPage
  companyId: string
  config: ConfigLista
  registros: CustomPageRecord[]
}

export function ListaView({ pagina, companyId, config, registros }: Props) {
  const router = useRouter()
  const [criando, setCriando] = useState(false)
  const [editando, setEditando] = useState<CustomPageRecord | null>(null)
  const [excluindo, setExcluindo] = useState<CustomPageRecord | null>(null)
  const [processando, setProcessando] = useState(false)

  const campos = config.campos ?? []
  const campoTitulo = campos[0]
  const camposResto = campos.slice(1)

  async function confirmarExclusao() {
    if (!excluindo) return
    setProcessando(true)
    const r = await excluirRegistroAction(excluindo.id, companyId)
    setProcessando(false)
    if (r.error) { toast.error(r.error); return }
    toast(`${config.nomeSingular} excluído.`)
    setExcluindo(null)
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <AddButton onClick={() => setCriando(true)} label={`Adicionar ${config.nomeSingular.toLowerCase()}`} />
      </div>

      <ul className="flex flex-col gap-2">
        {registros.length === 0 && <ListEmpty>Nenhum {config.nomeSingular.toLowerCase()} cadastrado ainda.</ListEmpty>}
        {registros.map((reg) => (
          <ListItem
            key={reg.id}
            title={campoTitulo ? formatarValor(reg.dados[campoTitulo.id], campoTitulo.tipo) : reg.id}
            subtitle={camposResto.length > 0 ? camposResto.map((c) => `${c.nome}: ${formatarValor(reg.dados[c.id], c.tipo)}`).join(' · ') : undefined}
            onClick={() => setEditando(reg)}
            actionsLabel={config.nomeSingular}
            actions={[
              { icon: 'pencil', label: 'Editar', onClick: () => setEditando(reg) },
              { icon: 'trash', label: 'Excluir', onClick: () => setExcluindo(reg), tone: 'danger' },
            ]}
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
      <ModalRegistro
        open={!!editando}
        onClose={() => setEditando(null)}
        pageId={pagina.id}
        companyId={companyId}
        nomeSingular={config.nomeSingular}
        campos={campos}
        registro={editando}
      />
      <ConfirmDialog
        open={!!excluindo}
        onClose={() => setExcluindo(null)}
        onConfirm={confirmarExclusao}
        title={`Excluir ${config.nomeSingular.toLowerCase()}`}
        message="Tem certeza que deseja excluir este registro?"
        confirmLabel="Excluir"
        loading={processando}
      />
    </div>
  )
}
