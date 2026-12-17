import { z } from 'zod'

// Formulário público de solicitação de pagamento/recebimento (sem login)
export const solicitacaoSchema = z.object({
  tipo: z.enum(['pagamento', 'recebimento'], { message: 'Selecione o tipo de solicitação' }),
  descricao: z.string().trim().min(1, 'Informe uma descrição').max(200, 'Use até 200 caracteres'),
  valor: z.string().trim().regex(/^(\d{1,3}(\.\d{3})*|\d+)([.,]\d{1,2})?$/, 'Informe um valor válido, como 150,00'),
  data_desejada: z.string().regex(/^\d{4}-\d{2}-\d{2}$|^$/, 'Informe uma data válida'),
  solicitante_nome: z.string().trim().min(1, 'Informe seu nome').max(160, 'Use até 160 caracteres'),
  solicitante_contato: z.string().trim().max(160, 'Use até 160 caracteres'),
  observacao: z.string().trim().max(1000, 'Use até 1.000 caracteres'),
  // Campo escondido: só robôs preenchem
  site: z.string().optional(),
})

export type SolicitacaoInput = z.infer<typeof solicitacaoSchema>
