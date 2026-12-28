import type { Contact } from '../queries'

// Peças comuns à lista e à página do contato

export function docMask(doc: string | null, tipo: 'PF' | 'PJ') {
  if (!doc) return null
  const d = doc.replace(/\D/g, '')
  if (tipo === 'PF') return d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : doc
  return d.length === 14 ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : doc
}

export function SeloContato({ texto, fundo, cor }: { texto: string; fundo: string; cor: string }) {
  return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap" style={{ backgroundColor: fundo, color: cor }}>{texto}</span>
}

export const PAPEL_SELO: Record<Contact['papel'], { texto: string; fundo: string; cor: string }> = {
  cliente: { texto: 'Cliente', fundo: '#DBEAFE', cor: '#1D4ED8' },
  fornecedor: { texto: 'Fornecedor', fundo: '#FEF3C7', cor: '#B45309' },
  ambos: { texto: 'Cliente e Fornecedor', fundo: '#F3F4F6', cor: '#6B7280' },
}
