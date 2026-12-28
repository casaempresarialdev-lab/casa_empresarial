'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Icon } from '@/components/ui/icon'
import { toast } from '@/lib/toast'
import { salvarModeloAction, uploadImagemBlocoAction } from '../actions'
import type { ProposalTemplate } from '../queries'
import { renderPropostaHtml } from '@/lib/propostas/render'
import {
  BLOCO_DESCRICAO, BLOCO_LABEL, TEXTOS_PRONTOS,
  type PropostaBloco, type PropostaBlocoTipo, type PropostaContexto,
} from '@/lib/propostas/types'

const TIPOS_ORDEM: PropostaBlocoTipo[] = [
  'logo', 'titulo', 'data', 'dados_empresa', 'dados_cliente',
  'tabela_itens', 'total', 'texto', 'imagem', 'linha', 'assinaturas',
]

interface Props {
  companyId: string
  template: ProposalTemplate | null
  empresa: PropostaContexto['empresa']
}

export function EditorProposta({ companyId, template, empresa }: Props) {
  const router = useRouter()
  const [nome, setNome] = useState(template?.nome ?? '')
  const [blocos, setBlocos] = useState<PropostaBloco[]>(template?.blocos ?? [])
  const [novoTipo, setNovoTipo] = useState<PropostaBlocoTipo>('titulo')
  const [salvando, setSalvando] = useState(false)
  const [enviandoImagem, setEnviandoImagem] = useState<string | null>(null)
  const textoRefs = useRef<Record<string, HTMLDivElement | null>>({})

  function adicionar() {
    const base: PropostaBloco = { id: crypto.randomUUID(), tipo: novoTipo }
    if (novoTipo === 'assinaturas') base.assinatura_linhas = ['Cliente', 'Empresa']
    if (novoTipo === 'data') base.data_modo = 'hoje'
    setBlocos((prev) => [...prev, base])
  }

  function atualizar(id: string, patch: Partial<PropostaBloco>) {
    setBlocos((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)))
  }

  function remover(id: string) {
    setBlocos((prev) => prev.filter((b) => b.id !== id))
  }

  function mover(index: number, dir: -1 | 1) {
    setBlocos((prev) => {
      const j = index + dir
      if (j < 0 || j >= prev.length) return prev
      const next = [...prev]
      ;[next[index], next[j]] = [next[j], next[index]]
      return next
    })
  }

  function execTexto(id: string, cmd: string) {
    const el = textoRefs.current[id]
    if (!el) return
    el.focus()
    document.execCommand(cmd, false)
    atualizar(id, { texto: el.innerHTML })
  }

  function inserirPronto(id: string, html: string) {
    const el = textoRefs.current[id]
    if (!el) return
    el.focus()
    document.execCommand('insertHTML', false, html)
    atualizar(id, { texto: el.innerHTML })
  }

  async function handleUploadImagem(id: string, file: File) {
    setEnviandoImagem(id)
    const fd = new FormData()
    fd.set('arquivo', file)
    const r = await toast.promise(uploadImagemBlocoAction(companyId, fd), {
      loading: 'Enviando imagem…', success: 'Imagem enviada.', error: 'Não foi possível enviar a imagem.',
    })
    setEnviandoImagem(null)
    if ('error' in r) return
    atualizar(id, { imagem_url: r.url })
  }

  async function handleSalvar() {
    if (!nome.trim()) { toast.error('Informe um nome para o modelo.'); return }
    setSalvando(true)
    const fd = new FormData()
    fd.set('nome', nome)
    fd.set('blocos', JSON.stringify(blocos))
    const r = await toast.promise(salvarModeloAction(companyId, template?.id ?? null, fd), {
      loading: 'Salvando modelo…', success: 'Modelo salvo.', error: 'Não foi possível salvar o modelo.',
    })
    setSalvando(false)
    if ('error' in r) return
    if (!template) router.push(`/operacional/propostas/${r.id}`)
    else router.refresh()
  }

  function handleVisualizar() {
    const ctx: PropostaContexto = {
      empresa,
      cliente: { tipoLabel: 'Cliente', nome: 'Cliente Exemplo Ltda', documentoLabel: 'CNPJ', documento: '00.000.000/0001-00' },
      itens: [
        { descricao: 'Produto ou serviço de exemplo', valor: 1500 },
        { descricao: 'Outro item de exemplo', valor: 350 },
      ],
    }
    const html = renderPropostaHtml(nome || 'Modelo de proposta', blocos, ctx)
    const win = window.open('', '_blank')
    if (!win) { toast.error('Permita pop-ups para visualizar o modelo.'); return }
    win.document.write(html)
    win.document.close()
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>
          {template ? 'Editar modelo' : 'Novo modelo'}
        </h1>
        <Breadcrumb current={template?.nome} />
      </div>

      <button type="button" onClick={() => router.push('/operacional/propostas')} className="inline-flex items-center gap-1 text-sm mb-3 hover:underline" style={{ color: 'var(--color-text-secondary)' }}>
        <Icon name="chevron-left" size={14} /> Voltar para <b>Proposta</b>
      </button>

      <div className="app-card p-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-end gap-3 justify-between">
          <div className="flex-1 min-w-[240px]">
            <Input label="Nome do modelo *" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Proposta de serviço padrão" />
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={handleVisualizar}>Visualizar com exemplo</Button>
            <Button type="button" variant="ghost" onClick={() => router.push('/operacional/propostas')}>Cancelar</Button>
            <Button type="button" loading={salvando} onClick={handleSalvar}>Salvar</Button>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <h2 className="text-sm font-bold uppercase tracking-wide" style={{ color: 'var(--color-text-secondary)', letterSpacing: '0.05em' }}>
            Blocos ({blocos.length})
          </h2>

          {blocos.length === 0 && (
            <p className="text-sm py-6 text-center rounded-xl border border-dashed" style={{ color: 'var(--color-text-muted)', borderColor: 'var(--color-card-border)' }}>
              Nenhum bloco adicionado ainda. Use o seletor abaixo para montar a proposta.
            </p>
          )}

          <div className="flex flex-col gap-3">
            {blocos.map((bloco, index) => (
              <div key={bloco.id} className="rounded-xl border p-4 flex flex-col gap-3" style={{ borderColor: 'var(--color-card-border)' }}>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{BLOCO_LABEL[bloco.tipo]}</p>
                    <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{BLOCO_DESCRICAO[bloco.tipo]}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button type="button" disabled={index === 0} onClick={() => mover(index, -1)}
                      className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 disabled:opacity-30"
                      style={{ color: 'var(--color-text-secondary)' }} aria-label="Mover para cima">↑</button>
                    <button type="button" disabled={index === blocos.length - 1} onClick={() => mover(index, 1)}
                      className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 disabled:opacity-30"
                      style={{ color: 'var(--color-text-secondary)' }} aria-label="Mover para baixo">↓</button>
                    <button type="button" onClick={() => remover(bloco.id)}
                      className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100"
                      style={{ color: 'var(--color-error)' }} aria-label="Remover bloco">
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                </div>

                {bloco.tipo === 'titulo' && (
                  <Input value={bloco.texto ?? ''} onChange={(e) => atualizar(bloco.id, { texto: e.target.value })} placeholder="Ex.: Proposta Comercial" />
                )}

                {bloco.tipo === 'data' && (
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-1.5 text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                      <input type="radio" checked={(bloco.data_modo ?? 'hoje') === 'hoje'} onChange={() => atualizar(bloco.id, { data_modo: 'hoje' })} />
                      Data de hoje (automática)
                    </label>
                    <label className="flex items-center gap-1.5 text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                      <input type="radio" checked={bloco.data_modo === 'fixa'} onChange={() => atualizar(bloco.id, { data_modo: 'fixa' })} />
                      Data fixa
                    </label>
                    {bloco.data_modo === 'fixa' && (
                      <Input type="date" value={bloco.data_fixa ?? ''} onChange={(e) => atualizar(bloco.id, { data_fixa: e.target.value })} className="w-44" />
                    )}
                  </div>
                )}

                {bloco.tipo === 'texto' && (
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-1">
                      <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execTexto(bloco.id, 'bold')}
                        className="w-8 h-8 rounded-lg border font-bold text-sm hover:bg-gray-50" style={{ borderColor: 'var(--color-bg-surface)' }}>B</button>
                      <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execTexto(bloco.id, 'italic')}
                        className="w-8 h-8 rounded-lg border italic text-sm hover:bg-gray-50" style={{ borderColor: 'var(--color-bg-surface)' }}>I</button>
                      <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execTexto(bloco.id, 'underline')}
                        className="w-8 h-8 rounded-lg border underline text-sm hover:bg-gray-50" style={{ borderColor: 'var(--color-bg-surface)' }}>U</button>
                      <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execTexto(bloco.id, 'insertUnorderedList')}
                        className="h-8 px-2 rounded-lg border text-sm hover:bg-gray-50" style={{ borderColor: 'var(--color-bg-surface)' }}>• Lista</button>
                      <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execTexto(bloco.id, 'insertOrderedList')}
                        className="h-8 px-2 rounded-lg border text-sm hover:bg-gray-50" style={{ borderColor: 'var(--color-bg-surface)' }}>1. Lista</button>
                      <span className="w-px h-6 mx-1" style={{ backgroundColor: 'var(--color-bg-surface)' }} />
                      {TEXTOS_PRONTOS.map((t) => (
                        <button key={t.label} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => inserirPronto(bloco.id, t.html)}
                          className="h-8 px-2 rounded-lg border text-xs hover:bg-gray-50" style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-secondary)' }}>
                          + {t.label}
                        </button>
                      ))}
                    </div>
                    <div
                      ref={(el) => { textoRefs.current[bloco.id] = el }}
                      contentEditable
                      suppressContentEditableWarning
                      onBlur={(e) => atualizar(bloco.id, { texto: e.currentTarget.innerHTML })}
                      dangerouslySetInnerHTML={{ __html: bloco.texto ?? '' }}
                      className="min-h-[90px] rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]"
                      style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
                    />
                  </div>
                )}

                {bloco.tipo === 'imagem' && (
                  <div className="flex items-center gap-3">
                    {bloco.imagem_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={bloco.imagem_url} alt="" className="h-16 rounded-lg border object-contain" style={{ borderColor: 'var(--color-bg-surface)' }} />
                    )}
                    <label className="inline-flex">
                      <span className="h-9 px-3 rounded-lg border text-sm font-medium flex items-center cursor-pointer hover:bg-gray-50"
                        style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-secondary)' }}>
                        {enviandoImagem === bloco.id ? 'Enviando…' : bloco.imagem_url ? 'Trocar imagem' : 'Enviar imagem'}
                      </span>
                      <input type="file" accept="image/*" className="hidden" disabled={enviandoImagem === bloco.id}
                        onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUploadImagem(bloco.id, f); e.target.value = '' }} />
                    </label>
                  </div>
                )}

                {bloco.tipo === 'assinaturas' && (
                  <div className="flex flex-col gap-2">
                    {(bloco.assinatura_linhas ?? []).map((linha, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <Input
                          value={linha}
                          onChange={(e) => {
                            const linhas = [...(bloco.assinatura_linhas ?? [])]
                            linhas[i] = e.target.value
                            atualizar(bloco.id, { assinatura_linhas: linhas })
                          }}
                          placeholder="Ex.: Cliente"
                        />
                        <button type="button" onClick={() => atualizar(bloco.id, { assinatura_linhas: (bloco.assinatura_linhas ?? []).filter((_, j) => j !== i) })}
                          className="w-9 h-9 shrink-0 flex items-center justify-center rounded-lg hover:bg-gray-100" style={{ color: 'var(--color-error)' }} aria-label="Remover linha">
                          <Icon name="trash" size={14} />
                        </button>
                      </div>
                    ))}
                    <Button type="button" variant="secondary" size="sm" className="self-start"
                      onClick={() => atualizar(bloco.id, { assinatura_linhas: [...(bloco.assinatura_linhas ?? []), ''] })}>
                      Adicionar linha
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 pt-2">
            <select
              value={novoTipo}
              onChange={(e) => setNovoTipo(e.target.value as PropostaBlocoTipo)}
              className="h-9 rounded-lg border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]"
              style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', backgroundColor: 'white' }}
            >
              {TIPOS_ORDEM.map((t) => <option key={t} value={t}>{BLOCO_LABEL[t]}</option>)}
            </select>
            <Button type="button" size="sm" variant="secondary" onClick={adicionar}>Adicionar bloco</Button>
          </div>
        </div>
      </div>
    </>
  )
}
