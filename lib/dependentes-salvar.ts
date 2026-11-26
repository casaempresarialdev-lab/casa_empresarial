import type { createAdminClient } from '@/lib/supabase/server'
import { isValidCpf } from '@/lib/validations/auth'
import { docsDoDependente, pendenciasDependente, rotuloParentesco, type DependenteInput, type DocDependenteKey } from '@/lib/dependentes'

type Admin = ReturnType<typeof createAdminClient>
type Docs = Partial<Record<DocDependenteKey, { path: string; nome: string }>>

const BUCKET = 'documentos'
const MAX_DOC_SIZE = 20 * 1024 * 1024
const PARENTESCOS = ['filho', 'enteado', 'conjuge', 'companheiro', 'outro']

/** Dependentes vindos do formulário: campo "dependentes_lista" (JSON) e arquivos "dep_<índice>_<documento>" */
export function lerDependentes(fd: FormData): DependenteInput[] | null {
  const bruto = fd.get('dependentes_lista')
  if (typeof bruto !== 'string') return null
  try {
    const lista = JSON.parse(bruto) as DependenteInput[]
    if (!Array.isArray(lista)) return null
    return lista.slice(0, 20).map((d) => ({
      id: typeof d.id === 'string' ? d.id : undefined,
      nome: String(d.nome ?? '').trim().replace(/\s+/g, ' ').slice(0, 200),
      cpf: String(d.cpf ?? '').replace(/\D/g, '').slice(0, 11),
      nascimento: String(d.nascimento ?? ''),
      parentesco: PARENTESCOS.includes(d.parentesco) ? d.parentesco : '',
      invalido: !!d.invalido,
    }))
  } catch {
    return null
  }
}

/** Confere os dependentes (campos e documentos obrigatórios); devolve a mensagem de erro ou null */
export async function conferirDependentes(admin: Admin, employeeId: string, lista: DependenteInput[], fd: FormData) {
  const existentes = await docsExistentes(admin, employeeId)
  for (const [i, d] of lista.entries()) {
    const temDoc = (key: DocDependenteKey) => {
      const f = fd.get(`dep_${i}_${key}`)
      return (f instanceof File && f.size > 0) || !!(d.id && existentes.get(d.id)?.[key])
    }
    const falta = pendenciasDependente(d, temDoc, isValidCpf)
    if (falta.length) return `Dependente ${i + 1}${d.nome ? ` (${d.nome})` : ''}: falta ${falta.join(', ')}.`
  }
  return null
}

async function docsExistentes(admin: Admin, employeeId: string) {
  const { data } = await admin.from('employee_dependents').select('id, documentos').eq('employee_id', employeeId)
  return new Map(((data ?? []) as { id: string; documentos: Docs }[]).map((d) => [d.id, d.documentos ?? {}]))
}

/**
 * Grava os dependentes: a lista enviada substitui a anterior. Quem já existia (mesmo id) mantém os arquivos que não
 * foram trocados; arquivos de dependentes removidos ou de documentos que deixaram de valer saem do armazenamento.
 */
export async function salvarDependentes(admin: Admin, opcoes: { companyId: string; employeeId: string; lista: DependenteInput[]; fd: FormData }) {
  const { companyId, employeeId, lista, fd } = opcoes
  const existentes = await docsExistentes(admin, employeeId)
  const enviados: string[] = []
  const linhas = []

  for (const [i, d] of lista.entries()) {
    const anteriores: Docs = (d.id && existentes.get(d.id)) || {}
    const validos = new Set(docsDoDependente(d).map((x) => x.key))
    const docs: Docs = {}
    for (const key of validos) {
      const f = fd.get(`dep_${i}_${key}`)
      if (f instanceof File && f.size > 0) {
        if (f.size > MAX_DOC_SIZE) return { error: `"${f.name}" excede 20 MB.` }
        const ext = f.name.split('.').pop()?.toLowerCase() || 'bin'
        const path = `funcionarios/${companyId}/${employeeId}/dependentes/${crypto.randomUUID()}_${key}.${ext}`
        const { error } = await admin.storage.from(BUCKET).upload(path, await f.arrayBuffer(), { contentType: f.type || 'application/octet-stream' })
        if (error) {
          if (enviados.length) await admin.storage.from(BUCKET).remove(enviados)
          return { error: `Erro no envio de "${f.name}": ${error.message}` }
        }
        enviados.push(path)
        docs[key] = { path, nome: f.name.slice(0, 200) }
      } else if (anteriores[key]) {
        docs[key] = anteriores[key]
      }
    }
    linhas.push({
      company_id: companyId,
      employee_id: employeeId,
      nome: d.nome,
      cpf: d.cpf || null,
      nascimento: d.nascimento || null,
      parentesco: d.parentesco,
      invalido: d.invalido,
      documentos: docs,
    })
  }

  // Arquivos que não ficam em nenhum dependente da nova lista
  const mantidos = new Set(linhas.flatMap((l) => Object.values(l.documentos).map((x) => x!.path)))
  const sobras = [...existentes.values()].flatMap((docs) => Object.values(docs).map((x) => x!.path)).filter((p) => !mantidos.has(p))

  const { error: errDel } = await admin.from('employee_dependents').delete().eq('employee_id', employeeId).eq('company_id', companyId)
  if (errDel) {
    if (enviados.length) await admin.storage.from(BUCKET).remove(enviados)
    return { error: errDel.message }
  }
  if (linhas.length) {
    const { error } = await admin.from('employee_dependents').insert(linhas)
    if (error) return { error: error.message }
  }
  if (sobras.length) await admin.storage.from(BUCKET).remove(sobras)
  return {}
}

export type DependenteGravado = {
  id: string
  nome: string
  cpf: string | null
  nascimento: string | null
  parentesco: 'filho' | 'enteado' | 'conjuge' | 'companheiro' | 'outro'
  invalido: boolean
  documentos: Docs
}

/** Dependentes do funcionário. Sem a migration 20261126000112, lista vazia. */
export async function getDependentes(admin: Admin, employeeId: string): Promise<DependenteGravado[]> {
  const { data, error } = await admin
    .from('employee_dependents')
    .select('id, nome, cpf, nascimento, parentesco, invalido, documentos')
    .eq('employee_id', employeeId)
    .order('created_at')
  if (error) return []
  return (data ?? []) as DependenteGravado[]
}

/** Para preencher o formulário: os dados e quais documentos já existem */
export const paraFormulario = (lista: DependenteGravado[]) =>
  lista.map((d) => ({ id: d.id, nome: d.nome, cpf: d.cpf ?? '', nascimento: d.nascimento ?? '', parentesco: d.parentesco, invalido: d.invalido, docs: Object.keys(d.documentos ?? {}) }))

/** Resumo para o histórico */
export const resumoDependentes = (lista: DependenteInput[]) =>
  lista.map((d) => `${d.nome} (${rotuloParentesco(d.parentesco)})`).join(', ')
