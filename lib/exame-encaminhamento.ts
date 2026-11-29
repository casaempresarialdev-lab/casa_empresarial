import type { createAdminClient } from '@/lib/supabase/server'
import { GUIA_TIPOS } from '@/lib/validations/admissao'

type Admin = ReturnType<typeof createAdminClient>
export type AnexoExame = { path: string; nome: string }
type AnexoEmail = { filename: string; content: Buffer }

const BUCKET = 'documentos'
/** Cada anexo do encaminhamento: até 4 MB; somados (com a guia), até 15 MB, por causa do e-mail */
export const ANEXO_EXAME_MAX_BYTES = 4 * 1024 * 1024
const TOTAL_MAX_BYTES = 15 * 1024 * 1024
const MAX_ANEXOS = 5

/** Formulário do encaminhamento: campos do exame, se a guia padrão vai e os anexos ("anexos") */
export function lerEncaminhamento(fd: FormData) {
  const arquivos = fd.getAll('anexos').filter((f): f is File => f instanceof File && f.size > 0)
  return {
    dados: {
      clinic_id: String(fd.get('clinic_id') ?? ''),
      data: String(fd.get('data') ?? ''),
      hora: String(fd.get('hora') ?? ''),
      orientacoes: String(fd.get('orientacoes') ?? ''),
    },
    enviarGuia: fd.get('enviar_guia') !== 'false',
    arquivos,
  }
}

export function conferirAnexos(arquivos: File[]) {
  if (arquivos.length > MAX_ANEXOS) return `Anexe até ${MAX_ANEXOS} documentos.`
  for (const f of arquivos) {
    if (!GUIA_TIPOS.includes(f.type)) return `"${f.name}" precisa ser PDF, JPG ou PNG.`
    if (f.size > ANEXO_EXAME_MAX_BYTES) return `"${f.name}" passa de 4 MB.`
  }
  if (arquivos.reduce((s, f) => s + f.size, 0) > TOTAL_MAX_BYTES) return 'Os anexos somados passam de 15 MB.'
  return null
}

/** Guarda os anexos junto dos arquivos da pessoa; em erro, desfaz o que já subiu */
export async function subirAnexos(admin: Admin, opcoes: { companyId: string; employeeId: string; arquivos: File[] }): Promise<{ anexos: AnexoExame[] } | { error: string }> {
  const anexos: AnexoExame[] = []
  for (const f of opcoes.arquivos) {
    const ext = f.name.split('.').pop()?.toLowerCase() || 'pdf'
    const path = `funcionarios/${opcoes.companyId}/${opcoes.employeeId}/exames/${crypto.randomUUID()}.${ext}`
    const { error } = await admin.storage.from(BUCKET).upload(path, await f.arrayBuffer(), { contentType: f.type })
    if (error) {
      await removerAnexos(admin, anexos)
      return { error: `Não foi possível enviar "${f.name}": ${error.message}` }
    }
    anexos.push({ path, nome: f.name.slice(0, 200) })
  }
  return { anexos }
}

export async function removerAnexos(admin: Admin, anexos: AnexoExame[]) {
  if (anexos.length) await admin.storage.from(BUCKET).remove(anexos.map((a) => a.path))
}

async function baixar(admin: Admin, path: string, nome: string | null, padrao: string): Promise<AnexoEmail | null> {
  const { data, error } = await admin.storage.from(BUCKET).download(path)
  if (error || !data) { console.error('[exame] anexo indisponível:', error?.message); return null }
  return { filename: nome || `${padrao}.${path.split('.').pop()}`, content: Buffer.from(await data.arrayBuffer()) }
}

/** Anexos do e-mail: a guia padrão (a da clínica ou, sem ela, a geral), se marcada, e os documentos anexados */
export async function anexosDoEmail(admin: Admin, opcoes: {
  enviarGuia: boolean
  guiaClinica: { path: string | null; nome: string | null }
  guiaGeral: { path: string | null; nome: string | null }
  anexos: AnexoExame[]
}) {
  const lista: AnexoEmail[] = []
  if (opcoes.enviarGuia) {
    const g = opcoes.guiaClinica.path ? opcoes.guiaClinica : opcoes.guiaGeral
    const guia = g.path ? await baixar(admin, g.path, g.nome, 'guia-de-encaminhamento') : null
    if (guia) lista.push(guia)
  }
  for (const a of opcoes.anexos) {
    const f = await baixar(admin, a.path, a.nome, 'documento')
    if (f) lista.push(f)
  }
  return lista
}

/** Colunas novas (migration 20261126000113) só quando fogem do padrão: sem a migration, o encaminhamento comum segue funcionando */
export const colunasAnexos = (enviarGuia: boolean, anexos: AnexoExame[]) => ({
  ...(enviarGuia ? {} : { enviar_guia: false }),
  ...(anexos.length ? { anexos } : {}),
})

/** Texto do histórico: o que foi junto */
export function resumoAnexos(enviouGuia: boolean, anexos: AnexoExame[]) {
  const partes = [enviouGuia ? 'guia padrão' : null, anexos.length ? `${anexos.length} ${anexos.length === 1 ? 'documento anexado' : 'documentos anexados'}` : null].filter(Boolean)
  return partes.length ? ` Com ${partes.join(' e ')}.` : ''
}
