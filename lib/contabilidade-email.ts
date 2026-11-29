import type { createAdminClient } from '@/lib/supabase/server'
import { sendEmail, type Anexo, type SendResult } from '@/lib/email'
import { escapeHtml, getEmailBranding, layoutEmail } from '@/lib/email-template'
import { z } from 'zod'
import { ARQUIVOS, arquivoVisivel } from '@/app/(app)/pessoas/funcionarios/components/ficha/ficha-config'
import { ROTULO_DOC_DEPENDENTE, type DocDependenteKey } from '@/lib/dependentes'
import { getDependentes } from '@/lib/dependentes-salvar'

type Admin = ReturnType<typeof createAdminClient>
type ArquivoKey = (typeof ARQUIVOS)[number]['key']

const BUCKET = 'documentos'
const MAX_EMAILS = 10
/** Soma dos anexos: acima disso, os provedores de e-mail costumam recusar */
const MAX_TOTAL_BYTES = 25 * 1024 * 1024

/** "a@x.com, b@y.com" → lista validada (sem repetidos); devolve o erro quando algum não é válido */
export function lerEmails(bruto: string): { emails: string[] } | { error: string } {
  const lista = [...new Set(bruto.split(/[,;\s]+/).map((e) => e.trim().toLowerCase()).filter(Boolean))]
  if (!lista.length) return { error: 'Informe o e-mail da contabilidade.' }
  if (lista.length > MAX_EMAILS) return { error: `Informe até ${MAX_EMAILS} e-mails.` }
  const invalido = lista.find((e) => !z.string().email().safeParse(e).success)
  if (invalido) return { error: `E-mail inválido: ${invalido}` }
  return { emails: lista }
}

/** E-mails gravados da contabilidade (sem a migration 20261126000114, vazio) */
export async function getEmailsContabilidade(admin: Admin, companyId: string) {
  const { data, error } = await admin.from('companies').select('contabilidade_emails').eq('id', companyId).maybeSingle()
  if (error) return ''
  return (data?.contabilidade_emails as string | null) ?? ''
}

const nomeArquivo = (rotulo: string, pessoa: string, path: string) =>
  `${rotulo} - ${pessoa}.${path.split('.').pop() ?? 'pdf'}`.replace(/[\\/:*?"<>|]/g, '-')

async function baixar(admin: Admin, path: string, filename: string): Promise<Anexo | null> {
  const { data, error } = await admin.storage.from(BUCKET).download(path)
  if (error || !data) { console.error('[contabilidade] arquivo indisponível:', path, error?.message); return null }
  return { filename, content: Buffer.from(await data.arrayBuffer()) }
}

/**
 * Documentos do funcionário para o e-mail: os arquivos da ficha (só as chaves pedidas, ou todos)
 * e, se pedido, os documentos dos dependentes.
 */
export async function documentosDoFuncionario(admin: Admin, opcoes: { employeeId: string; chaves?: ArquivoKey[]; dependentes?: boolean }) {
  const { data } = await admin.from('employees').select('*').eq('id', opcoes.employeeId).maybeSingle()
  const emp = data as (Record<string, unknown> & { nome: string }) | null
  if (!emp) return { anexos: [] as Anexo[], faltando: [] as string[] }

  const anexos: Anexo[] = []
  const faltando: string[] = []
  for (const a of ARQUIVOS) {
    if (opcoes.chaves && !opcoes.chaves.includes(a.key)) continue
    const path = emp[a.col] as string | null
    if (!arquivoVisivel(a, !!path) || !path) continue
    const f = await baixar(admin, path, nomeArquivo(a.label, emp.nome, path))
    if (f) anexos.push(f)
    else faltando.push(a.label)
  }

  if (opcoes.dependentes) {
    for (const d of await getDependentes(admin, opcoes.employeeId)) {
      for (const [key, doc] of Object.entries(d.documentos ?? {})) {
        if (!doc) continue
        const f = await baixar(admin, doc.path, nomeArquivo(`${ROTULO_DOC_DEPENDENTE[key as DocDependenteKey] ?? key} (dependente)`, d.nome, doc.path))
        if (f) anexos.push(f)
        else faltando.push(`${ROTULO_DOC_DEPENDENTE[key as DocDependenteKey] ?? key} de ${d.nome}`)
      }
    }
  }
  return { anexos, faltando }
}

/** Ficha em PDF gerada na tela, enviada junto do formulário ("ficha") */
export async function fichaDoFormulario(fd: FormData, pessoa: string): Promise<Anexo | { error: string }> {
  const f = fd.get('ficha')
  if (!(f instanceof File) || f.size === 0) return { error: 'Não foi possível gerar a ficha em PDF.' }
  if (f.type !== 'application/pdf' || f.size > 10 * 1024 * 1024) return { error: 'Ficha em PDF inválida.' }
  return { filename: `Ficha - ${pessoa}.pdf`.replace(/[\\/:*?"<>|]/g, '-'), content: Buffer.from(await f.arrayBuffer()) }
}

/** Envia o e-mail para a contabilidade com a ficha e os documentos em anexo */
export async function enviarParaContabilidade(opcoes: {
  companyId: string
  emails: string[]
  assunto: string
  paragrafos: string[]
  /** Linhas "rótulo: valor" em destaque (dados da rescisão, por exemplo) */
  dados?: [string, string][]
  anexos: Anexo[]
}): Promise<SendResult | { status: 'grande_demais' }> {
  const total = opcoes.anexos.reduce((s, a) => s + a.content.length, 0)
  if (total > MAX_TOTAL_BYTES) return { status: 'grande_demais' }

  const branding = await getEmailBranding(opcoes.companyId)
  const lista = opcoes.anexos.map((a) => a.filename)
  const dados = opcoes.dados ?? []
  const texto = [
    ...opcoes.paragrafos,
    ...(dados.length ? [dados.map(([r, v]) => `${r}: ${v}`).join('\n')] : []),
    `Em anexo:\n${lista.map((n) => `- ${n}`).join('\n')}`,
  ].join('\n\n')

  return sendEmail({
    to: opcoes.emails,
    subject: opcoes.assunto,
    text: texto,
    attachments: opcoes.anexos,
    html: layoutEmail({
      branding,
      previa: opcoes.paragrafos[0] ?? opcoes.assunto,
      titulo: opcoes.assunto,
      blocos: [
        ...opcoes.paragrafos.map((p) => ({ tipo: 'texto' as const, html: escapeHtml(p) })),
        ...(dados.length ? [{ tipo: 'texto' as const, html: dados.map(([r, v]) => `<strong>${escapeHtml(r)}:</strong> ${escapeHtml(v)}`).join('<br>') }] : []),
        { tipo: 'texto' as const, html: `<strong>Em anexo:</strong><br>${lista.map((n) => `• ${escapeHtml(n)}`).join('<br>')}` },
        { tipo: 'nota' as const, html: `Enviado pelo sistema de gestão de ${escapeHtml(branding.nome)}.` },
      ],
    }),
  }).catch(() => ({ status: 'falhou' as const, error: 'erro no envio' }))
}

/** Mensagem para a tela quando o e-mail não saiu */
export function erroEnvio(r: Exclude<Awaited<ReturnType<typeof enviarParaContabilidade>>, { status: 'enviado' }>) {
  if (r.status === 'grande_demais') return 'Os anexos somados passam de 25 MB, acima do que o e-mail aceita. Baixe os arquivos e envie por outro meio.'
  if (r.status === 'nao_configurado') return 'O envio de e-mails não está configurado no sistema.'
  return `O e-mail não foi enviado: ${r.error}`
}

/** Grava os e-mails usados, para virem preenchidos da próxima vez (sem a migration, segue sem gravar) */
export async function lembrarEmails(admin: Admin, companyId: string, emails: string[]) {
  const { error } = await admin.from('companies').update({ contabilidade_emails: emails.join(', ') }).eq('id', companyId)
  if (error) console.error('[contabilidade] e-mails não gravados:', error.message)
}
