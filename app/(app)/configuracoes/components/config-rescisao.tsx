'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm, type UseFormReturn } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Accordion } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from '@/lib/toast'
import {
  CAMPOS_COMUNICADO, CAMPOS_EXAME_DEMISSIONAL, COMUNICADO_ASSUNTO_PADRAO, COMUNICADO_MODELO_PADRAO,
  EXAME_DEMISSIONAL_ASSUNTO_PADRAO, EXAME_DEMISSIONAL_MODELO_PADRAO, configRescisaoSchema, type ConfigRescisaoInput,
} from '@/lib/validations/rescisao'
import { salvarConfigRescisaoAction } from '../actions'
import type { ConfigRescisao as Config } from '../../pessoas/rescisao/queries'
import { ConfigEtapas } from './config-etapas'

type Form = UseFormReturn<ConfigRescisaoInput>

/** Assunto e texto de um e-mail, com os campos para inserir no cursor e o "Restaurar o padrão" */
function EditorEmail({ form, id, assunto, modelo, campos, padrao }: {
  form: Form
  id: string
  assunto: 'comunicado_assunto' | 'exame_assunto'
  modelo: 'comunicado_modelo' | 'exame_modelo'
  campos: readonly { campo: string; descricao: string }[]
  padrao: { assunto: string; modelo: string }
}) {
  const { register, setValue, getValues, formState: { errors } } = form
  const modeloRef = useRef<HTMLTextAreaElement | null>(null)
  const campoModelo = register(modelo)

  // Insere o campo onde está o cursor
  function inserirCampo(campo: string) {
    const el = modeloRef.current
    const atual = getValues(modelo)
    const inicio = el?.selectionStart ?? atual.length
    const fim = el?.selectionEnd ?? atual.length
    const trecho = `{${campo}}`
    setValue(modelo, atual.slice(0, inicio) + trecho + atual.slice(fim), { shouldDirty: true })
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(inicio + trecho.length, inicio + trecho.length) })
  }

  return (
    <>
      <Input label="Assunto do e-mail *" error={errors[assunto]?.message} {...register(assunto)} />
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor={id} className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>Texto do e-mail *</label>
          <button
            type="button"
            onClick={() => { setValue(modelo, padrao.modelo, { shouldDirty: true }); setValue(assunto, padrao.assunto, { shouldDirty: true }) }}
            className="text-xs font-medium hover:underline"
            style={{ color: 'var(--color-brand)' }}
          >
            Restaurar o padrão
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {campos.map((c) => (
            <button key={c.campo} type="button" onClick={() => inserirCampo(c.campo)}
              className="text-xs px-2 py-1 rounded-md border transition-colors hover:bg-[var(--color-brand-light)]"
              style={{ borderColor: 'var(--color-card-border)', color: 'var(--color-text-secondary)' }}>
              {c.descricao}
            </button>
          ))}
        </div>
        <textarea
          id={id}
          rows={10}
          {...campoModelo}
          ref={(el) => { campoModelo.ref(el); modeloRef.current = el }}
          className="w-full rounded-lg border px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]"
          style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', backgroundColor: '#fff' }}
        />
        {errors[modelo] && <p className="text-xs" style={{ color: 'var(--color-error)' }}>{errors[modelo]?.message}</p>}
      </div>
    </>
  )
}

function Notificar({ form, campo, titulo, detalhe }: { form: Form; campo: 'comunicado_notificar' | 'exame_notificar'; titulo: string; detalhe: string }) {
  return (
    <label className="flex items-start gap-2.5 text-sm cursor-pointer" style={{ color: 'var(--color-text-secondary)' }}>
      <input type="checkbox" className="mt-0.5 w-4 h-4 shrink-0" style={{ accentColor: 'var(--color-brand)' }} {...form.register(campo)} />
      <span>
        <span className="font-medium">{titulo}</span>
        <span className="block text-xs mt-0.5" style={{ color: 'var(--color-text-muted)' }}>{detalhe}</span>
      </span>
    </label>
  )
}

// Configurações da rescisão: as etapas (salvas no botão próprio), o comunicado de desligamento e o e-mail do exame demissional
export function ConfigRescisao({ companyId, inicial, clinicas }: { companyId: string; inicial: Config; clinicas: number }) {
  const router = useRouter()
  const [aberto, setAberto] = useState<'comunicado' | 'exame' | null>(null)

  const form = useForm<ConfigRescisaoInput>({
    resolver: zodResolver(configRescisaoSchema),
    defaultValues: {
      comunicado_notificar: inicial.comunicado_notificar,
      comunicado_assunto: inicial.comunicado_assunto,
      comunicado_modelo: inicial.comunicado_modelo,
      exame_notificar: inicial.exame_notificar,
      exame_assunto: inicial.exame_assunto,
      exame_modelo: inicial.exame_modelo,
    },
  })
  const { handleSubmit, watch, formState: { isSubmitting } } = form
  const comunicado = watch('comunicado_notificar')
  const exame = watch('exame_notificar')

  async function salvar(d: ConfigRescisaoInput) {
    const r = await toast.promise(salvarConfigRescisaoAction(companyId, d), {
      loading: 'Salvando…',
      success: 'Configurações da rescisão salvas.',
      error: 'Não foi possível salvar.',
    })
    if (!('error' in r)) router.refresh()
  }

  // Erro de validação: abre a seção com o campo destacado
  function invalido(erros: Partial<Record<keyof ConfigRescisaoInput, unknown>>) {
    setAberto(Object.keys(erros).some((k) => k.startsWith('comunicado')) ? 'comunicado' : 'exame')
    toast.error('Confira os campos destacados.')
  }

  const alternar = (s: 'comunicado' | 'exame') => setAberto((a) => (a === s ? null : s))
  const salvarBotao = <div className="flex justify-end"><Button type="submit" loading={isSubmitting}>Salvar</Button></div>

  return (
    <div className="flex flex-col gap-4">
      <ConfigEtapas companyId={companyId} inicial={inicial.etapas} processo="rescisao" />

      <form onSubmit={handleSubmit(salvar, invalido)} noValidate className="flex flex-col gap-4">
        <Accordion
          titulo="Comunicado de desligamento"
          icone="mail"
          resumo={comunicado ? 'enviado ao funcionário ao registrar o aviso prévio' : 'sem e-mail ao funcionário'}
          aberto={aberto === 'comunicado'}
          onAlternar={() => alternar('comunicado')}
        >
          <div className="flex flex-col gap-5">
            <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
              Usado na etapa &quot;Aviso prévio&quot;: ao registrar o aviso, o comunicado pode ir por e-mail ao funcionário, com o tipo de desligamento, o aviso e o último dia.
            </p>
            <Notificar
              form={form}
              campo="comunicado_notificar"
              titulo="Enviar o comunicado ao funcionário por e-mail"
              detalhe="Vem marcado ao registrar o aviso prévio; dá para desmarcar em cada rescisão."
            />
            <EditorEmail
              form={form}
              id="rescisao-comunicado-modelo"
              assunto="comunicado_assunto"
              modelo="comunicado_modelo"
              campos={CAMPOS_COMUNICADO}
              padrao={{ assunto: COMUNICADO_ASSUNTO_PADRAO, modelo: COMUNICADO_MODELO_PADRAO }}
            />
            {salvarBotao}
          </div>
        </Accordion>

        <Accordion
          titulo="Exame demissional"
          icone="stethoscope"
          resumo={`${clinicas ? `${clinicas} ${clinicas === 1 ? 'clínica cadastrada' : 'clínicas cadastradas'}` : 'Nenhuma clínica cadastrada'} · ${exame ? 'funcionário avisado por e-mail' : 'sem e-mail ao funcionário'}`}
          aberto={aberto === 'exame'}
          onAlternar={() => alternar('exame')}
        >
          <div className="flex flex-col gap-5">
            <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
              Usado na etapa &quot;Encaminhar para exame demissional&quot;. As clínicas são as de Segurança e Saúde → Clínicas parceiras; a guia geral é a da aba Admissão.
            </p>
            <Notificar
              form={form}
              campo="exame_notificar"
              titulo="Enviar o encaminhamento ao funcionário por e-mail"
              detalhe="O e-mail leva a clínica, a data e as orientações, com a guia em anexo."
            />
            <EditorEmail
              form={form}
              id="rescisao-exame-modelo"
              assunto="exame_assunto"
              modelo="exame_modelo"
              campos={CAMPOS_EXAME_DEMISSIONAL}
              padrao={{ assunto: EXAME_DEMISSIONAL_ASSUNTO_PADRAO, modelo: EXAME_DEMISSIONAL_MODELO_PADRAO }}
            />
            {salvarBotao}
          </div>
        </Accordion>
      </form>
    </div>
  )
}
