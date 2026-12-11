import { sendEmail, type SendResult } from '@/lib/email'
import { escapeHtml, getEmailBranding, layoutEmail } from '@/lib/email-template'
import { preencherModelo } from '@/lib/validations/admissao'

const fmtData = (d: string) => d.split('-').reverse().join('/')

/** Comunicado de desligamento: texto das configurações da rescisão. Cada parágrafo do modelo vira um bloco do e-mail. */
export async function enviarComunicadoDesligamento(opcoes: {
  companyId: string
  assunto: string
  modelo: string
  nome: string
  email: string
  cargo: string | null
  tipoDesligamento: string
  /** "Trabalhado, 33 dias", "Indenizado"... */
  avisoPrevio: string
  comunicacao: string
  ultimoDia: string
}): Promise<SendResult> {
  const { companyId, assunto, modelo, nome, email, cargo, tipoDesligamento, avisoPrevio, comunicacao, ultimoDia } = opcoes
  const branding = await getEmailBranding(companyId)
  const valores = {
    nome,
    empresa: branding.nome,
    cargo: cargo ?? '',
    tipo_desligamento: tipoDesligamento,
    aviso_previo: avisoPrevio,
    data_comunicacao: fmtData(comunicacao),
    ultimo_dia: fmtData(ultimoDia),
  }
  const titulo = preencherModelo(assunto, valores)
  const texto = preencherModelo(modelo, valores)
  const paragrafos = texto.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)

  return sendEmail({
    to: email,
    subject: titulo,
    text: texto,
    html: layoutEmail({
      branding,
      previa: paragrafos[1] ?? paragrafos[0] ?? titulo,
      titulo,
      blocos: paragrafos.map((p) => ({ tipo: 'texto' as const, html: escapeHtml(p).replace(/\n/g, '<br>') })),
    }),
  }).catch(() => ({ status: 'falhou' as const, error: 'erro no envio' }))
}
