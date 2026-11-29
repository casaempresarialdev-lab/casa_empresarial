import { NextResponse } from 'next/server'
import { getEmployeeDocUrlAction } from '../../../actions'
import { ARQUIVOS } from '../../../components/ficha/ficha-config'

/**
 * Link fixo de um arquivo do funcionário (usado no PDF da ficha): confere login e permissão a cada acesso
 * e redireciona para um link temporário do armazenamento. Sem login, o middleware leva para o /login.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; doc: string }> }) {
  const { id, doc } = await params
  const arquivo = ARQUIVOS.find((a) => a.key === doc)
  if (!arquivo) return new NextResponse('Documento inválido.', { status: 404 })

  const r = await getEmployeeDocUrlAction(id, arquivo.key)
  if (!r.url) return new NextResponse(r.error ?? 'Arquivo não encontrado.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
  return NextResponse.redirect(r.url)
}
