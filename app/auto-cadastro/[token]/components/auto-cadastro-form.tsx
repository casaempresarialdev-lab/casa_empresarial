'use client'

import { useEffect, useState } from 'react'
import { useForm, type FieldErrors } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { FotoPicker } from '@/components/ui/foto-picker'
import { Stepper } from '@/components/ui/form-steps'
import { PublicoAviso } from '@/components/layout/publico-shell'
import { toast } from '@/lib/toast'
import { autoCadastroSchema, type AutoCadastroInput } from '@/lib/validations/auto-cadastro'
import { GRAU_OPTIONS, maskCpf, maskTelefone } from '@/app/(app)/pessoas/funcionarios/components/ficha/ficha-config'
import { docsObrigatorios } from '../../docs-obrigatorios'
import { isValidCpf } from '@/lib/validations/auth'
import { pendenciasDependente } from '@/lib/dependentes'
import { EtapaDependentes, dependenteDoBanco, novoDependente, type DependenteForm, type DependenteInicial } from './etapa-dependentes'

const MAX_ARQUIVO = 20 * 1024 * 1024

const DOCUMENTOS = [
  { key: 'cin', label: 'Identidade (CIN)' },
  { key: 'cnh', label: 'CNH' },
  { key: 'cpf', label: 'CPF' },
  { key: 'ctps', label: 'CTPS' },
  { key: 'pis', label: 'PIS' },
  { key: 'titulo_eleitor', label: 'Título de Eleitor' },
  { key: 'certidao', label: 'Certidão Nasc./Casamento' },
  { key: 'comprovante_residencia', label: 'Comprovante de Residência' },
]

interface Props {
  /** Envia os dados: pelo link (candidato) ou pelo painel (empresa) */
  enviar: (fd: FormData) => Promise<{ success?: true; error?: string }>
  /** No painel: em vez da mensagem de agradecimento, avisa quem chamou */
  onConcluido?: () => void
  /** No painel, dentro de outra caixa: sem o cartão próprio */
  semCartao?: boolean
  employeeName: string
  companyName: string
  /** Dados já conhecidos (candidatura, ficha): o candidato só confere e completa */
  inicial: AutoCadastroInput
  tipoContrato: string | null
  /** Documentos obrigatórios já enviados antes */
  docsExistentes: string[]
  /** Foto obrigatória (link do candidato); se já houver uma na ficha, não precisa enviar de novo */
  fotoObrigatoria?: boolean
  fotoExistente?: boolean
  /** Dependentes já cadastrados (edição pelo painel ou novo preenchimento) */
  dependentesIniciais?: DependenteInicial[]
}

type ChaveEtapa = 'pessoais' | 'trabalho' | 'dependentes' | 'documentos' | 'foto'

// Etapas do preenchimento: cada uma valida os próprios campos antes de avançar
export function AutoCadastroForm({ enviar: enviarDados, onConcluido, semCartao, employeeName, companyName, inicial, tipoContrato, docsExistentes, fotoObrigatoria = false, fotoExistente = false, dependentesIniciais = [] }: Props) {
  const painel = !!onConcluido
  // "ROGELSON" → "Rogelson" no título
  const nomeTitulo = employeeName.split(' ')[0].toLowerCase().replace(/^\p{L}/u, (l) => l.toUpperCase())
  const primeiroNome = employeeName.split(' ')[0]
  const pj = tipoContrato === 'pj' || tipoContrato === 'autonomo'
  const obrigatorios = docsObrigatorios(tipoContrato)
  // PJ/autônomo não têm documentos trabalhistas
  const documentos = DOCUMENTOS.filter((d) => !pj || !['ctps', 'pis'].includes(d.key))

  const { register, handleSubmit, trigger, setValue, watch, formState: { errors } } = useForm<AutoCadastroInput>({
    resolver: zodResolver(autoCadastroSchema(pj)),
    defaultValues: { ...inicial, cpf: maskCpf(inicial.cpf), telefone: maskTelefone(inicial.telefone) },
  })

  // Dependentes: a quantidade informada em "Dados pessoais" cria a etapa própria, com um bloco por dependente
  const qtdDependentes = pj ? 0 : Math.min(20, Math.max(0, parseInt(watch('dependentes') || '0') || 0))
  const [deps, setDeps] = useState<DependenteForm[]>(() => dependentesIniciais.map(dependenteDoBanco))
  const [pendenciasDeps, setPendenciasDeps] = useState<Record<number, string[]>>({})
  useEffect(() => {
    setDeps((atual) => atual.length === qtdDependentes
      ? atual
      : atual.length > qtdDependentes ? atual.slice(0, qtdDependentes) : [...atual, ...Array.from({ length: qtdDependentes - atual.length }, novoDependente)])
  }, [qtdDependentes])

  const etapas: { key: ChaveEtapa; label: string; campos: (keyof AutoCadastroInput)[] }[] = [
    { key: 'pessoais', label: 'Dados pessoais', campos: ['cpf', 'rg', 'nascimento', 'telefone', 'email', 'grau_instrucao', 'dependentes'] },
    { key: 'trabalho', label: pj ? 'Dados bancários' : 'Trabalho e banco', campos: ['pis_pasep', 'numero_ctps', 'serie_ctps', 'uf_ctps', 'ctps_emissao', 'certificado_reservista', 'dados_bancarios'] },
    ...(qtdDependentes > 0 ? [{ key: 'dependentes' as const, label: 'Dependentes', campos: [] }] : []),
    { key: 'documentos', label: 'Documentos', campos: [] },
    { key: 'foto', label: 'Foto', campos: [] },
  ]

  const [etapaIdx, setEtapa] = useState(0)
  const etapa = Math.min(etapaIdx, etapas.length - 1)
  const chave = etapas[etapa].key
  const ultima = etapa === etapas.length - 1

  /** Confere os dependentes; marca o que falta e devolve se está tudo certo */
  function conferirDeps() {
    const p: Record<number, string[]> = {}
    deps.forEach((d, i) => {
      const falta = pendenciasDependente(d, (k) => !!d.arquivos[k] || d.existentes.includes(k), isValidCpf)
      if (falta.length) p[i] = falta
    })
    setPendenciasDeps(p)
    const primeiro = Object.keys(p)[0]
    if (primeiro !== undefined) {
      toast.error(`Dependente ${Number(primeiro) + 1}: falta ${p[Number(primeiro)].join(', ')}.`)
      return false
    }
    return true
  }
  const [arquivos, setArquivos] = useState<Record<string, File | undefined>>({})
  const [docsFaltando, setDocsFaltando] = useState<string[]>([])
  const [foto, setFoto] = useState<File | null>(null)
  const [fotoPreview, setFotoPreview] = useState<string | null>(null)
  const [fotoFaltando, setFotoFaltando] = useState(false)
  const exigeFoto = fotoObrigatoria && !fotoExistente
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [enviado, setEnviado] = useState(false)

  useEffect(() => () => { if (fotoPreview) URL.revokeObjectURL(fotoPreview) }, [fotoPreview])

  const faltando = () => obrigatorios.filter((d) => !arquivos[d.key] && !docsExistentes.includes(d.key))

  async function avancar() {
    if (etapas[etapa].campos.length && !(await trigger(etapas[etapa].campos, { shouldFocus: true }))) {
      toast.error('Confira os campos destacados.')
      return
    }
    if (chave === 'dependentes' && !conferirDeps()) return
    if (chave === 'documentos' && faltando().length) {
      setDocsFaltando(faltando().map((d) => d.key))
      toast.error(`Anexe: ${faltando().map((d) => d.label).join(', ')}.`)
      return
    }
    setErro('')
    setEtapa(etapa + 1)
  }

  function escolher(key: string, file: File | undefined) {
    if (!file) return
    if (file.size > MAX_ARQUIVO) { toast.error(`"${file.name}" passa de 20 MB.`); return }
    setArquivos((a) => ({ ...a, [key]: file }))
    setDocsFaltando((f) => f.filter((k) => k !== key))
  }

  async function enviar(d: AutoCadastroInput) {
    // Etapa de dependentes pulada pelo indicador de etapas: confere antes de enviar
    if (deps.length && !conferirDeps()) {
      setEtapa(etapas.findIndex((e) => e.key === 'dependentes'))
      return
    }
    if (exigeFoto && !foto) {
      setFotoFaltando(true)
      toast.error('Adicione uma foto sua para concluir.')
      return
    }
    setEnviando(true)
    setErro('')
    const fd = new FormData()
    for (const [k, v] of Object.entries(d)) fd.set(k, v)
    if (foto) fd.set('doc_foto', foto)
    for (const doc of documentos) {
      const file = arquivos[doc.key]
      if (file) fd.set(`doc_${doc.key}`, file)
    }
    // Dependentes: dados em JSON e arquivos "dep_<índice>_<documento>" (lista vazia apaga os anteriores)
    if (!pj) {
      fd.set('dependentes_lista', JSON.stringify(deps.map(({ id, nome, cpf, nascimento, parentesco, invalido }) => ({ id, nome, cpf, nascimento, parentesco, invalido }))))
      deps.forEach((dep, i) => {
        for (const [k, file] of Object.entries(dep.arquivos)) if (file) fd.set(`dep_${i}_${k}`, file)
      })
    }
    const r = await enviarDados(fd)
    setEnviando(false)
    if (r.error) { setErro(r.error); return }
    if (onConcluido) { onConcluido(); return }
    setEnviado(true)
  }

  function invalido(erros: FieldErrors<AutoCadastroInput>) {
    // Um campo de etapa anterior ficou com problema: volta para ela
    const i = etapas.findIndex((e) => e.campos.some((c) => erros[c]))
    if (i >= 0) setEtapa(i)
    toast.error('Confira os campos destacados.')
  }

  function handleForm(e: React.FormEvent<HTMLFormElement>) {
    // Enter nas etapas intermediárias avança em vez de enviar
    if (!ultima) { e.preventDefault(); void avancar(); return }
    void handleSubmit(enviar, invalido)(e)
  }

  if (enviado) {
    return (
      <PublicoAviso
        icon="check"
        tom="sucesso"
        titulo="Dados enviados"
        texto={`Obrigado, ${primeiroNome}! Suas informações foram recebidas pela equipe da ${companyName}, que entrará em contato com os próximos passos.`}
      />
    )
  }

  return (
    <>
    {/* Página do candidato: saudação fora da caixa, na cor da empresa */}
    {!painel && (
      <div>
        <h2 className="text-2xl sm:text-3xl font-extrabold" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Olá, {nomeTitulo}!</h2>
        <p className="text-base mt-1 font-medium" style={{ color: 'var(--color-brand)' }}>Confira o que já está preenchido e complete o restante.</p>
      </div>
    )}
    {/* Página do candidato: letra um pouco maior nos campos e nos textos de apoio (no painel, o tamanho do sistema) */}
    <div className={[
      semCartao ? '' : 'app-card p-6 sm:p-8',
      painel ? '' : '[&_label]:text-[15px] [&_input]:text-base [&_select]:text-base [&_textarea]:text-base [&_form_p.text-sm]:text-[15px]',
    ].join(' ')}>
      <Stepper labels={etapas.map((e) => e.label)} step={etapa} onSelect={setEtapa} />

      {/* Todas as etapas ficam no mesmo formulário (só escondidas), para não perder o que foi digitado */}
      <form onSubmit={handleForm} noValidate className="flex flex-col gap-5">
        {/* ── 1. Dados pessoais ── */}
        <div className={chave === 'pessoais' ? 'flex flex-col gap-4' : 'hidden'}>
          {painel && (
            <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Confira o que já está preenchido e complete o restante.</p>
          )}
          {/* Três colunas em telas largas: CPF, RG, nascimento / telefone, e-mail (duplo) / grau, dependentes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {/* "*" antes do nome: em nomes longos, no fim ele era cortado */}
            <Input label="* CPF" inputMode="numeric" placeholder="000.000.000-00" error={errors.cpf?.message}
              {...register('cpf', { onChange: (e) => setValue('cpf', maskCpf(e.target.value)) })} />
            <Input label="Identidade" error={errors.rg?.message} {...register('rg')} />
            <Input label="* Data de nascimento" type="date" error={errors.nascimento?.message} {...register('nascimento')} />
            <Input label="* Telefone / WhatsApp" inputMode="tel" placeholder="(00) 00000-0000" error={errors.telefone?.message}
              {...register('telefone', { onChange: (e) => setValue('telefone', maskTelefone(e.target.value)) })} />
            <div className="sm:col-span-2">
              <Input label="* E-mail" type="email" placeholder="seu@email.com" error={errors.email?.message} {...register('email')} />
            </div>
            <Select label="* Grau de instrução" options={GRAU_OPTIONS} placeholder="Selecionar..." error={errors.grau_instrucao?.message} {...register('grau_instrucao')} />
            {!pj && <Input label="* Dependentes (IR)" type="number" min={0} error={errors.dependentes?.message} {...register('dependentes')} />}
          </div>
        </div>

        {/* ── 2. Trabalho e banco ── */}
        <div className={chave === 'trabalho' ? 'flex flex-col gap-4' : 'hidden'}>
          {!pj && (
            <>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <Input label="* Número da CTPS" inputMode="numeric" placeholder="Ex.: 1234567" error={errors.numero_ctps?.message} {...register('numero_ctps')} />
              <Input label="* Série da CTPS" placeholder="Ex.: 001" error={errors.serie_ctps?.message} {...register('serie_ctps')} />
              <Input label="UF da CTPS" placeholder="Ex.: BA" maxLength={2} error={errors.uf_ctps?.message} {...register('uf_ctps')} />
              <Input label="Emissão da CTPS" type="date" error={errors.ctps_emissao?.message} {...register('ctps_emissao')} />
              <Input label="PIS / PASEP" placeholder="000.00000.00-0" error={errors.pis_pasep?.message} {...register('pis_pasep')} />
              <Input label="Certificado de reservista" placeholder="Nº / categoria" {...register('certificado_reservista')} />
            </div>
            <p className="text-xs -mt-2" style={{ color: 'var(--color-text-muted)' }}>Na CTPS digital, o número é o CPF; UF e emissão podem ficar em branco.</p>
            </>
          )}
          <div className="flex flex-col gap-1">
            <label htmlFor="dados-bancarios" className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>* Dados bancários</label>
            <textarea
              id="dados-bancarios"
              rows={3}
              placeholder="Banco, agência, conta corrente e/ou chave PIX"
              aria-invalid={!!errors.dados_bancarios || undefined}
              className={`w-full rounded-lg border px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 ${errors.dados_bancarios ? 'border-red-400 focus:ring-red-300' : 'focus:ring-[var(--color-brand)]'}`}
              style={{ borderColor: errors.dados_bancarios ? undefined : 'var(--color-bg-surface)', color: 'var(--color-text-primary)', backgroundColor: '#fff' }}
              {...register('dados_bancarios')}
            />
            {errors.dados_bancarios && <p className="text-xs" style={{ color: 'var(--color-error)' }}>{errors.dados_bancarios.message}</p>}
          </div>
        </div>

        {/* ── Dependentes (só com dependentes informados) ── */}
        {deps.length > 0 && (
          <div className={chave === 'dependentes' ? undefined : 'hidden'}>
            <EtapaDependentes
              deps={deps}
              onChange={(n) => { setDeps(n); if (Object.keys(pendenciasDeps).length) setPendenciasDeps({}) }}
              pendencias={pendenciasDeps}
            />
          </div>
        )}

        {/* ── Documentos ── */}
        <div className={chave === 'documentos' ? 'flex flex-col gap-3' : 'hidden'}>
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
            Obrigatórios: {obrigatorios.map((d) => d.label).join(', ')}. Imagem (JPG, PNG) ou PDF, até 20 MB cada.
          </p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {documentos.map((d) => {
              const file = arquivos[d.key]
              const obrigatorio = obrigatorios.some((o) => o.key === d.key)
              const jaEnviado = docsExistentes.includes(d.key)
              const tem = !!file || jaEnviado
              const destacar = docsFaltando.includes(d.key)
              return (
                <li
                  key={d.key}
                  className="flex items-center gap-3 rounded-xl border px-3.5 py-3"
                  style={{
                    borderColor: destacar ? '#F87171' : tem ? 'var(--color-brand)' : 'var(--color-card-border)',
                    backgroundColor: tem ? 'var(--color-brand-light)' : '#fff',
                  }}
                >
                  <span className="shrink-0" style={{ color: tem ? 'var(--color-brand)' : 'var(--color-text-muted)' }}><Icon name="file" size={18} /></span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate" style={{ color: 'var(--color-text-primary)' }}>{obrigatorio && '* '}{d.label}</p>
                    <p className="text-xs truncate" style={{ color: 'var(--color-text-muted)' }}>{file ? file.name : jaEnviado ? 'Já enviado' : obrigatorio ? 'Obrigatório' : 'Opcional'}</p>
                  </div>
                  {file ? (
                    <button type="button" onClick={() => setArquivos((a) => ({ ...a, [d.key]: undefined }))} className="text-xs font-medium px-2 py-1 rounded-lg shrink-0 hover:bg-white/70" style={{ color: '#B91C1C' }}>
                      Remover
                    </button>
                  ) : (
                    <label className="text-xs font-medium px-2 py-1 rounded-lg cursor-pointer shrink-0 hover:bg-[var(--color-brand-light)]" style={{ color: 'var(--color-brand)' }}>
                      {jaEnviado ? 'Trocar' : 'Anexar'}
                      <input type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => { escolher(d.key, e.target.files?.[0]); e.target.value = '' }} />
                    </label>
                  )}
                </li>
              )
            })}
          </ul>
        </div>

        {/* ── 4. Foto ── */}
        <div className={chave === 'foto' ? 'flex flex-col gap-4' : 'hidden'}>
          <p className="text-sm" style={{ color: fotoFaltando ? 'var(--color-error)' : 'var(--color-text-muted)' }}>
            {exigeFoto
              ? 'Obrigatória: envie uma foto sua, de rosto, para a sua ficha na empresa.'
              : fotoObrigatoria
                ? 'Sua foto já está na ficha. Se quiser, envie outra para trocar.'
                : painel ? 'Opcional: a foto aparece na ficha do funcionário.' : 'Opcional: a foto aparece na sua ficha na empresa.'}
          </p>
          <FotoPicker
            preview={fotoPreview}
            alt="Sua foto"
            onPick={(file) => { setFoto(file); setFotoPreview(URL.createObjectURL(file)); setFotoFaltando(false) }}
            onRemove={() => { setFoto(null); setFotoPreview(null) }}
            disabled={enviando}
          />
        </div>

        {erro && <p className="text-sm p-3 rounded-lg bg-red-50" style={{ color: '#B91C1C' }} role="alert">{erro}</p>}

        <div className="flex items-center justify-between gap-2 pt-2">
          {etapa > 0 ? (
            <Button type="button" variant="secondary" style={{ color: 'var(--color-text-secondary)', borderColor: 'var(--color-card-border-hover)' }} onClick={() => setEtapa(etapa - 1)} disabled={enviando}>Voltar</Button>
          ) : <span />}
          {ultima ? (
            <Button key="enviar" type="submit" loading={enviando} style={{ color: 'var(--cor-sobre-marca, #fff)' }}>{painel ? 'Salvar dados' : 'Enviar dados'}</Button>
          ) : (
            <Button key="avancar" type="button" style={{ color: 'var(--cor-sobre-marca, #fff)' }} onClick={avancar}>Avançar</Button>
          )}
        </div>

        {!painel && (
          <p className="text-xs text-center" style={{ color: 'var(--color-text-muted)' }}>
            Seus dados são protegidos e usados exclusivamente para fins trabalhistas.
          </p>
        )}
      </form>
    </div>
    </>
  )
}
