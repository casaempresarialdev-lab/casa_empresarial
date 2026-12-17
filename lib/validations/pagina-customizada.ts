import { z } from 'zod'

export const criarPaginaSchema = z.object({
  grupo: z.enum(['admin', 'financeiro', 'pessoas', 'operacional', 'marketing']),
  tipo: z.enum(['lista', 'kanban', 'form', 'painel', 'docs', 'texto']),
  nome: z.string().trim().min(2, 'Informe um nome com pelo menos 2 letras').max(60, 'Use até 60 caracteres'),
})

export const renomearPaginaSchema = z.object({
  nome: z.string().trim().min(2, 'Informe um nome com pelo menos 2 letras').max(60, 'Use até 60 caracteres'),
})

const campoSchema = z.object({
  id: z.string(),
  nome: z.string().trim().min(1, 'Informe o nome do campo').max(60, 'Use até 60 caracteres'),
  tipo: z.enum(['t', 'l', 'n', 'm', 'd', 'e']),
  opcoes: z.array(z.string()).optional(),
  obrigatorio: z.boolean(),
})

export const configListaSchema = z.object({
  nomeSingular: z.string().trim().min(1, 'Informe o nome de um registro').max(40, 'Use até 40 caracteres'),
  campos: z.array(campoSchema).min(1, 'Crie pelo menos um campo'),
})

export const configFormSchema = configListaSchema

export const configKanbanSchema = z.object({
  nomeSingular: z.string().trim().min(1, 'Informe o nome de um cartão').max(40, 'Use até 40 caracteres'),
  mostrarValor: z.boolean(),
  etapas: z.array(z.object({ id: z.string(), nome: z.string().trim().min(1, 'Informe o nome da etapa').max(40, 'Use até 40 caracteres') })).min(1, 'Crie pelo menos uma etapa'),
  campos: z.array(campoSchema).min(1, 'Crie pelo menos um campo'),
})

export const configPainelSchema = z.object({
  indicadores: z.array(z.object({
    id: z.string(),
    nome: z.string().trim().min(1, 'Informe o nome do indicador').max(60, 'Use até 60 caracteres'),
    fonte: z.enum(['manual', 'contagem', 'soma']),
    valorManual: z.number().optional(),
    paginaRefId: z.string().optional(),
    campoRefId: z.string().optional(),
    nota: z.string().max(80, 'Use até 80 caracteres').optional(),
  })),
})

export const configTextoSchema = z.object({
  titulo: z.string().trim().max(80, 'Use até 80 caracteres'),
  texto: z.string().trim().max(5000, 'Use até 5.000 caracteres'),
  links: z.array(z.object({ nome: z.string().trim().min(1, 'Informe o nome do link').max(60), url: z.string().trim().url('Informe um link válido, começando com http:// ou https://') })),
})
