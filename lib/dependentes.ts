// Dependentes do funcionário: parentescos e documentos exigidos, conforme o parentesco e a idade.
// Mesmas regras no formulário (link do candidato e painel) e no servidor (lib/admissao-dados.ts).

export type Parentesco = 'filho' | 'enteado' | 'conjuge' | 'companheiro' | 'outro'

export const PARENTESCOS: { value: Parentesco; label: string }[] = [
  { value: 'filho', label: 'Filho(a)' },
  { value: 'enteado', label: 'Enteado(a)' },
  { value: 'conjuge', label: 'Cônjuge (casados)' },
  { value: 'companheiro', label: 'Companheiro(a) (união estável)' },
  { value: 'outro', label: 'Outro (irmão, neto, menor sob guarda…)' },
]

export const rotuloParentesco = (p: string) => PARENTESCOS.find((x) => x.value === p)?.label.replace(/ \(.*\)$/, '') ?? p

export type DocDependenteKey =
  | 'cpf' | 'rg' | 'certidao_nascimento' | 'rg_ou_certidao' | 'vacinacao' | 'escolar' | 'invalidez'
  | 'casamento' | 'uniao_estavel' | 'guarda' | 'dependencia'

export const ROTULO_DOC_DEPENDENTE: Record<DocDependenteKey, string> = {
  cpf: 'CPF',
  rg: 'Identidade',
  certidao_nascimento: 'Certidão de nascimento',
  rg_ou_certidao: 'Identidade ou certidão de nascimento',
  vacinacao: 'Cartão de vacinação',
  escolar: 'Comprovante de frequência escolar',
  invalidez: 'Atestado de invalidez',
  casamento: 'Certidão de casamento',
  uniao_estavel: 'Escritura ou termo de união estável',
  guarda: 'Guarda judicial ou termo de tutela/adoção',
  dependencia: 'Comprovante de dependência econômica ou laudo',
}

export type DocExigido = { key: DocDependenteKey; label: string; obrigatorio: boolean; ajuda?: string }

/** Dependente como vem do formulário */
export type DependenteInput = {
  /** Id de um dependente já gravado (edição pelo painel), para manter os arquivos */
  id?: string
  nome: string
  cpf: string
  nascimento: string
  parentesco: Parentesco | ''
  invalido: boolean
}

/** Idade completa em anos na data de hoje (Brasília) */
export function idade(nascimento: string, hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nascimento)) return null
  const [a, m, d] = nascimento.split('-').map(Number)
  const [ha, hm, hd] = hoje.split('-').map(Number)
  return ha - a - (hm < m || (hm === m && hd < d) ? 1 : 0)
}

/** Documentos exigidos de um dependente, pelo parentesco e pela idade */
export function docsDoDependente(d: Pick<DependenteInput, 'parentesco' | 'nascimento' | 'invalido'>): DocExigido[] {
  const anos = idade(d.nascimento)
  const doc = (key: DocDependenteKey, obrigatorio: boolean, ajuda?: string): DocExigido => ({ key, label: ROTULO_DOC_DEPENDENTE[key], obrigatorio, ajuda })
  const lista: DocExigido[] = [doc('cpf', true, 'Obrigatório em qualquer idade, inclusive bebês')]

  if (d.parentesco === 'filho' || d.parentesco === 'enteado') {
    lista.push(doc('certidao_nascimento', true))
    lista.push(doc('rg', false, 'Se já tiver'))
    if (anos === null || anos < 7) lista.push(doc('vacinacao', anos !== null, 'Atualizado, para menores de 7 anos'))
    if (anos === null || anos >= 4) {
      // Escola obrigatória dos 4 aos 17; depois, opcional (universitário)
      lista.push(doc('escolar', anos !== null && anos <= 17, anos !== null && anos > 17 ? 'Se for universitário' : 'A partir dos 4 anos'))
    }
    if (d.invalido) lista.push(doc('invalidez', true))
  } else if (d.parentesco === 'conjuge' || d.parentesco === 'companheiro') {
    lista.push(doc('rg', true))
    lista.push(d.parentesco === 'conjuge' ? doc('casamento', true) : doc('uniao_estavel', true))
    if (d.invalido) lista.push(doc('dependencia', true, 'Laudo médico da incapacidade'))
  } else if (d.parentesco === 'outro') {
    lista.push(doc('rg_ou_certidao', true, 'Identidade se já tiver; senão, a certidão de nascimento'))
    lista.push(doc('guarda', true))
    lista.push(doc('dependencia', d.invalido, d.invalido ? 'Laudo médico da incapacidade' : 'Se houver'))
  } else {
    lista.push(doc('rg_ou_certidao', true))
  }
  return lista
}

const soDigitos = (v: string) => v.replace(/\D/g, '')

/**
 * O que falta no dependente (campos e documentos obrigatórios), ou lista vazia.
 * temDoc: o documento foi enviado agora ou já existe.
 */
export function pendenciasDependente(d: DependenteInput, temDoc: (key: DocDependenteKey) => boolean, cpfValido: (cpf: string) => boolean): string[] {
  const falta: string[] = []
  if (!d.nome.trim()) falta.push('nome')
  if (!d.parentesco) falta.push('parentesco')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.nascimento)) falta.push('data de nascimento')
  if (!cpfValido(soDigitos(d.cpf))) falta.push('CPF válido')
  if (d.parentesco) {
    for (const doc of docsDoDependente(d)) if (doc.obrigatorio && !temDoc(doc.key)) falta.push(doc.label)
  }
  return falta
}
