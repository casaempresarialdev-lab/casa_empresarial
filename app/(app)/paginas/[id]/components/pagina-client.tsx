'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { ActionMenu, type ActionMenuItem } from '@/components/ui/action-menu'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { toast } from '@/lib/toast'
import { renomearPaginaAction, excluirPaginaAction } from '../../actions'
import type { CustomPage, CustomPageRecord, CustomPageFolder, CustomPageDocument, PaginaParaIndicador } from '../../queries'
import type { ConfigLista, ConfigKanban, ConfigForm, ConfigPainel, ConfigTexto } from '@/lib/menu-customizado/types'
import { ListaView } from './lista-view'
import { KanbanView } from './kanban-view'
import { FormView } from './form-view'
import { PainelView } from './painel-view'
import { DocsView } from './docs-view'
import { TextoView } from './texto-view'
import { ModalConfigurarCampos } from './modal-configurar-campos'
import { ModalConfigurarEtapas } from './modal-configurar-etapas'
import { ModalConfigurarIndicadores } from './modal-configurar-indicadores'
import { ModalConfigurarTexto } from './modal-configurar-texto'

interface Props {
  pagina: CustomPage
  companyId: string
  registros: CustomPageRecord[]
  pastas: CustomPageFolder[]
  documentos: CustomPageDocument[]
  paginasIndicador: PaginaParaIndicador[]
  valoresIndicadores: Record<string, number>
}

export function PaginaCustomizadaClient({ pagina, companyId, registros, pastas, documentos, paginasIndicador, valoresIndicadores }: Props) {
  const router = useRouter()
  const [renomeando, setRenomeando] = useState(false)
  const [nome, setNome] = useState(pagina.nome)
  const [salvandoNome, setSalvandoNome] = useState(false)
  const [configurando, setConfigurando] = useState(false)
  const [excluindo, setExcluindo] = useState(false)
  const [processando, setProcessando] = useState(false)

  async function salvarNome() {
    if (!nome.trim()) return
    setSalvandoNome(true)
    const r = await renomearPaginaAction(pagina.id, companyId, nome)
    setSalvandoNome(false)
    if ('error' in r && r.error) { toast.error(r.error); return }
    toast('Nome atualizado.')
    setRenomeando(false)
    router.refresh()
  }

  async function confirmarExclusao() {
    setProcessando(true)
    const r = await excluirPaginaAction(pagina.id, companyId)
    setProcessando(false)
    if ('error' in r && r.error) { toast.error(r.error); return }
    toast('Página excluída.')
    router.push('/dashboard')
    router.refresh()
  }

  const acoes: ActionMenuItem[] = [
    ...(pagina.tipo !== 'docs' ? [{ icon: 'settings' as const, label: 'Configurar', onClick: () => setConfigurando(true) }] : []),
    { icon: 'pencil', label: 'Renomear', onClick: () => setRenomeando(true) },
    { icon: 'trash', label: 'Excluir página', onClick: () => setExcluindo(true), tone: 'danger' },
  ]

  return (
    <div className="flex flex-col min-h-[calc(100dvh-5.5rem)] md:min-h-[calc(100dvh-3rem)]">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="flex items-center gap-2">
          <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>{pagina.nome}</h1>
          <ActionMenu label={`Ações de ${pagina.nome}`} items={acoes} />
        </div>
        <Breadcrumb current={pagina.nome} />
      </div>

      {pagina.tipo === 'lista' && <ListaView pagina={pagina} companyId={companyId} config={pagina.config as unknown as ConfigLista} registros={registros} />}
      {pagina.tipo === 'kanban' && <KanbanView pagina={pagina} companyId={companyId} config={pagina.config as unknown as ConfigKanban} registros={registros} />}
      {pagina.tipo === 'form' && <FormView pagina={pagina} companyId={companyId} config={pagina.config as unknown as ConfigForm} registros={registros} />}
      {pagina.tipo === 'painel' && <PainelView pagina={pagina} companyId={companyId} config={pagina.config as unknown as ConfigPainel} paginasIndicador={paginasIndicador} valores={valoresIndicadores} />}
      {pagina.tipo === 'docs' && <DocsView pagina={pagina} companyId={companyId} pastas={pastas} documentos={documentos} />}
      {pagina.tipo === 'texto' && <TextoView config={pagina.config as unknown as ConfigTexto} />}

      {pagina.tipo === 'lista' && <ModalConfigurarCampos open={configurando} onClose={() => setConfigurando(false)} pagina={pagina} companyId={companyId} config={pagina.config as unknown as ConfigLista} />}
      {pagina.tipo === 'form' && <ModalConfigurarCampos open={configurando} onClose={() => setConfigurando(false)} pagina={pagina} companyId={companyId} config={pagina.config as unknown as ConfigForm} />}
      {pagina.tipo === 'kanban' && <ModalConfigurarEtapas open={configurando} onClose={() => setConfigurando(false)} pagina={pagina} companyId={companyId} config={pagina.config as unknown as ConfigKanban} temCartoes={(etapaId: string) => registros.some((r) => r.etapa === etapaId)} />}
      {pagina.tipo === 'painel' && <ModalConfigurarIndicadores open={configurando} onClose={() => setConfigurando(false)} pagina={pagina} companyId={companyId} config={pagina.config as unknown as ConfigPainel} paginasIndicador={paginasIndicador} />}
      {pagina.tipo === 'texto' && <ModalConfigurarTexto open={configurando} onClose={() => setConfigurando(false)} pagina={pagina} companyId={companyId} config={pagina.config as unknown as ConfigTexto} />}

      <Modal open={renomeando} onClose={() => setRenomeando(false)} title="Renomear página">
        <div className="flex flex-col gap-4">
          <Input label="Nome da página" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={60} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setRenomeando(false)}>Cancelar</Button>
            <Button type="button" onClick={salvarNome} loading={salvandoNome}>Salvar</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={excluindo}
        onClose={() => setExcluindo(false)}
        onConfirm={confirmarExclusao}
        title="Excluir página"
        message={<>Excluir a página <strong>{pagina.nome}</strong>? Tudo o que está nela também será excluído, e ela sai do menu lateral.</>}
        confirmLabel="Excluir"
        loading={processando}
      />
    </div>
  )
}
