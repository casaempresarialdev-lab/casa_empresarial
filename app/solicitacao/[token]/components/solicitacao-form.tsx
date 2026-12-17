'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { solicitacaoSchema, type SolicitacaoInput } from '@/lib/validations/solicitacao'
import { enviarSolicitacaoAction } from '../actions'

export function SolicitacaoForm({ token, empresa }: { token: string; empresa: string }) {
  const [erro, setErro] = useState<string | null>(null)
  const [enviada, setEnviada] = useState(false)

  const { register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm<SolicitacaoInput>({
    resolver: zodResolver(solicitacaoSchema),
    defaultValues: {
      tipo: 'pagamento', descricao: '', valor: '', data_desejada: '',
      solicitante_nome: '', solicitante_contato: '', observacao: '', site: '',
    },
  })

  const tipo = watch('tipo')

  async function onSubmit(dados: SolicitacaoInput) {
    setErro(null)
    const r = await enviarSolicitacaoAction(token, dados)
    if ('error' in r) { setErro(r.error ?? 'Não foi possível enviar.'); return }
    setEnviada(true)
  }

  if (enviada) {
    return (
      <div className="py-6 flex flex-col items-center text-center gap-3">
        <span className="w-14 h-14 rounded-full flex items-center justify-center" style={{ backgroundColor: '#DCFCE7', color: '#15803D' }}>
          <Icon name="check" size={28} />
        </span>
        <h3 className="text-lg font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>Solicitação enviada</h3>
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
          Obrigado! A equipe financeira da {empresa} vai revisar sua solicitação.
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
      <div className="flex gap-2">
        {(['pagamento', 'recebimento'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setValue('tipo', t)}
            className="flex-1 py-2 rounded-lg text-sm font-medium border transition-colors"
            style={{
              backgroundColor: tipo === t ? 'var(--color-primary)' : 'white',
              borderColor: tipo === t ? 'var(--color-primary-dark)' : 'var(--color-bg-surface)',
              color: tipo === t ? 'var(--color-primary-darker)' : 'var(--color-text-secondary)',
            }}
          >
            {t === 'pagamento' ? '📉 Pedir pagamento' : '📈 Pedir recebimento'}
          </button>
        ))}
      </div>

      <Input label="Descrição *" placeholder="Ex: Reembolso de material, venda avulsa..." error={errors.descricao?.message} {...register('descricao')} />

      <div className="grid grid-cols-2 gap-3">
        <Input label="Valor (R$) *" inputMode="decimal" placeholder="0,00" error={errors.valor?.message} {...register('valor')} />
        <Input label="Data desejada" type="date" error={errors.data_desejada?.message} {...register('data_desejada')} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Input label="Seu nome *" autoComplete="name" error={errors.solicitante_nome?.message} {...register('solicitante_nome')} />
        <Input label="Contato (telefone/e-mail)" error={errors.solicitante_contato?.message} {...register('solicitante_contato')} />
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>Observações</label>
        <textarea rows={3} placeholder="Informações adicionais..." {...register('observacao')}
          className="w-full rounded-lg border px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]"
          style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }} />
        {errors.observacao && <p className="text-xs" style={{ color: 'var(--color-error)' }}>{errors.observacao.message}</p>}
      </div>

      {/* Campo escondido contra robôs: pessoas não veem nem preenchem */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', height: 0, overflow: 'hidden' }}>
        <label>Site<input type="text" tabIndex={-1} autoComplete="off" {...register('site')} /></label>
      </div>

      {erro && <p className="text-sm p-3 rounded-lg bg-red-50" style={{ color: 'var(--color-error)' }} role="alert">{erro}</p>}

      <Button type="submit" size="lg" loading={isSubmitting}>Enviar solicitação</Button>
    </form>
  )
}
