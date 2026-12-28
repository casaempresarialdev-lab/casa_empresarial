'use client'

import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { statusCed } from '@/lib/marketing/calendario'

// Peças pequenas do Calendário Editorial: selo de status, ícone de cada rede e confirmação de exclusão.

const SELO: Record<string, { fundo: string; cor: string }> = {
  ideia: { fundo: '#F3F4F6', cor: '#6B7280' },
  fazendo: { fundo: '#FEF3C7', cor: '#B45309' },
  feito: { fundo: '#DBEAFE', cor: '#1D4ED8' },
  agendado: { fundo: '#DCFCE7', cor: '#15803D' },
  publicado: { fundo: '#DCFCE7', cor: '#15803D' },
}

export function SeloStatus({ status }: { status: string }) {
  const s = SELO[status] ?? SELO.ideia
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap" style={{ backgroundColor: s.fundo, color: s.cor }}>
      {statusCed(status)}
    </span>
  )
}

// Desenhos simples por rede (os mesmos do protótipo), no traço dos demais ícones do sistema
const DESENHO: Record<string, React.ReactNode> = {
  instagram: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  facebook: <><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><circle cx="17" cy="9" r="2.5" /><path d="M17 14c2.5 0 4 2 4 5" /></>,
  tiktok: <><path d="M9 18V5l10-2v13" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="16.5" cy="16" r="2.5" /></>,
  linkedin: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5h6v2M3 13h18" /></>,
  youtube: <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M10 9l5 3-5 3z" /></>,
  site: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></>,
}

export function IconeRede({ rede, size = 34 }: { rede: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="var(--color-brand)" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {DESENHO[rede] ?? DESENHO.site}
    </svg>
  )
}

const TEXTOS = {
  publicacao: ['Excluir esta publicação?', 'Ela será apagada da agenda e não dá para desfazer.'],
  ideia: ['Excluir esta ideia?', 'Ela será apagada e não dá para desfazer.'],
  registro: ['Excluir este registro?', 'O registro do mês será apagado e não dá para desfazer.'],
} as const

export function ExcluirDialog({ tipo, nome, loading, onClose, onConfirm }: {
  tipo: keyof typeof TEXTOS | null
  nome?: string
  loading: boolean
  onClose: () => void
  onConfirm: () => void
}) {
  const t = tipo ? TEXTOS[tipo] : TEXTOS.publicacao
  return (
    <ConfirmDialog
      open={!!tipo}
      onClose={() => { if (!loading) onClose() }}
      onConfirm={onConfirm}
      loading={loading}
      title={t[0]}
      confirmLabel="Excluir"
      message={<p>{nome && <><strong>{nome}</strong>. </>}{t[1]}</p>}
    />
  )
}
