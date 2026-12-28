'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { toast } from '@/lib/toast'
import { createContactAction, updateContactAction } from '../actions'
import type { Contact, Endereco } from '../queries'

// Cadastro do contato em página inteira (protótipo: "← Voltar", seções em cartões com título e
// explicação, Salvar e Cancelar no fim). Substitui o antigo modal, com os mesmos campos.

function maskCPF(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 3) return d
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`
}

function maskCNPJ(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 14)
  return d
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2')
}

function maskCep(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 8)
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d
}

const ENDERECO_VAZIO: Endereco = { cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '', codigo_ibge: '' }

const PAPEIS = [
  { value: 'cliente', label: 'Cliente' },
  { value: 'fornecedor', label: 'Fornecedor' },
  { value: 'ambos', label: 'Cliente e Fornecedor' },
] as const

const labelSty = { color: 'var(--color-text-secondary)' }
const fieldCls = 'h-10 w-full rounded-lg border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]'
const fieldSty = { borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', backgroundColor: '#fff' }
const areaCls = 'w-full rounded-lg border px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]'

function Secao({ titulo, descricao, children }: { titulo: string; descricao: string; children: React.ReactNode }) {
  return (
    <section className="app-card p-6 flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-bold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{titulo}</h2>
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>{descricao}</p>
      </div>
      {children}
    </section>
  )
}

function Escolha<T extends string>({ id, label, value, options, onChange }: { id: string; label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium" style={labelSty}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)} className={fieldCls} style={fieldSty}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  )
}

// Busca de endereço por CEP (ViaCEP) — mesmo serviço já usado em Minha Empresa
async function buscarCep(cep: string): Promise<Partial<Endereco> | null> {
  const digits = cep.replace(/\D/g, '')
  if (digits.length !== 8) return null
  try {
    const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`)
    const json = await res.json()
    if (json.erro) return null
    return { logradouro: json.logradouro || '', bairro: json.bairro || '', cidade: json.localidade || '', uf: json.uf || '', codigo_ibge: json.ibge || '' }
  } catch {
    return null
  }
}

function CamposEndereco({ prefixo, endereco, onChange }: { prefixo: string; endereco: Endereco; onChange: (e: Endereco) => void }) {
  const [buscando, setBuscando] = useState(false)

  async function aoSairDoCep() {
    setBuscando(true)
    const parcial = await buscarCep(endereco.cep ?? '')
    setBuscando(false)
    if (parcial) onChange({ ...endereco, ...parcial })
  }

  const set = (k: keyof Endereco) => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...endereco, [k]: e.target.value })

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <Input
        id={`${prefixo}-cep`} label="CEP" value={endereco.cep ?? ''} inputMode="numeric" placeholder="00000-000"
        hint={buscando ? 'Buscando endereço...' : 'Ao sair do campo, o endereço é preenchido.'}
        onChange={(e) => onChange({ ...endereco, cep: maskCep(e.target.value) })}
        onBlur={aoSairDoCep}
      />
      <Input id={`${prefixo}-logradouro`} label="Rua ou avenida" value={endereco.logradouro ?? ''} onChange={set('logradouro')} />
      <Input id={`${prefixo}-numero`} label="Número" value={endereco.numero ?? ''} onChange={set('numero')} />
      <Input id={`${prefixo}-complemento`} label="Complemento" value={endereco.complemento ?? ''} onChange={set('complemento')} />
      <Input id={`${prefixo}-bairro`} label="Bairro" value={endereco.bairro ?? ''} onChange={set('bairro')} />
      <Input id={`${prefixo}-cidade`} label="Cidade" value={endereco.cidade ?? ''} onChange={set('cidade')} />
      <Input id={`${prefixo}-uf`} label="UF" value={endereco.uf ?? ''} maxLength={2} onChange={(e) => onChange({ ...endereco, uf: e.target.value.toUpperCase() })} />
    </div>
  )
}

interface Props {
  companyId: string
  contact: Contact | null
}

export function ContatoFormPage({ companyId, contact }: Props) {
  const router = useRouter()
  const editando = !!contact
  const voltarPara = editando ? `/operacional/contatos/${contact!.id}` : '/operacional/contatos'
  const fotoInputRef = useRef<HTMLInputElement>(null)

  const docInicial = contact?.cpf_cnpj ?? ''
  const [nome, setNome] = useState(contact?.nome ?? '')
  const [nomeFantasia, setNomeFantasia] = useState(contact?.nome_fantasia ?? '')
  const [tipo, setTipo] = useState<'PF' | 'PJ'>(contact?.tipo ?? 'PF')
  const [papel, setPapel] = useState<'cliente' | 'fornecedor' | 'ambos'>(contact?.papel ?? 'ambos')
  const [cpfCnpj, setCpfCnpj] = useState(docInicial ? (contact?.tipo === 'PJ' ? maskCNPJ(docInicial) : maskCPF(docInicial)) : '')
  const [dataNascimentoAbertura, setDataNascimentoAbertura] = useState(contact?.data_nascimento_abertura?.slice(0, 10) ?? '')
  const [email, setEmail] = useState(contact?.email ?? '')
  const [emailNotas, setEmailNotas] = useState(contact?.email_notas ?? '')
  const [telefone, setTelefone] = useState(contact?.telefone ?? '')
  const [whatsapp, setWhatsapp] = useState(contact?.whatsapp ?? '')
  const [site, setSite] = useState(contact?.site ?? '')
  const [pessoaContato, setPessoaContato] = useState(contact?.pessoa_contato ?? '')
  const [cargoContato, setCargoContato] = useState(contact?.cargo_contato ?? '')
  const [endereco, setEndereco] = useState<Endereco>(contact?.endereco ?? ENDERECO_VAZIO)
  const [mesmoEnderecoEntrega, setMesmoEnderecoEntrega] = useState(!contact?.endereco_entrega)
  const [enderecoEntrega, setEnderecoEntrega] = useState<Endereco>(contact?.endereco_entrega ?? ENDERECO_VAZIO)
  const [pix, setPix] = useState(contact?.pix ?? '')
  const [banco, setBanco] = useState(contact?.dados_bancarios?.banco ?? '')
  const [agencia, setAgencia] = useState(contact?.dados_bancarios?.agencia ?? '')
  const [conta, setConta] = useState(contact?.dados_bancarios?.conta ?? '')
  const [tipoConta, setTipoConta] = useState(contact?.dados_bancarios?.tipo_conta ?? '')
  const [comoConheceu, setComoConheceu] = useState(contact?.como_conheceu ?? '')
  const [lgpdAutorizado, setLgpdAutorizado] = useState(contact?.lgpd_autorizado ?? false)
  const [observacao, setObservacao] = useState(contact?.observacao ?? '')
  const [fotoPreview, setFotoPreview] = useState<string | null>(contact?.foto_url ?? null)
  const [salvando, setSalvando] = useState(false)
  const [erroNome, setErroNome] = useState('')

  function trocarTipo(t: 'PF' | 'PJ') {
    setTipo(t)
    setCpfCnpj('')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!nome.trim()) {
      setErroNome('Campo obrigatório.')
      document.getElementById('contato-nome')?.focus()
      return
    }
    setSalvando(true)

    const fd = new FormData()
    const fotoFile = fotoInputRef.current?.files?.[0]
    if (fotoFile) fd.set('foto_file', fotoFile)
    fd.set('nome', nome.trim())
    fd.set('nome_fantasia', nomeFantasia)
    fd.set('tipo', tipo)
    fd.set('papel', papel)
    fd.set('cpf_cnpj', cpfCnpj)
    fd.set('data_nascimento_abertura', dataNascimentoAbertura)
    fd.set('email', email)
    fd.set('email_notas', emailNotas)
    fd.set('telefone', telefone)
    fd.set('whatsapp', whatsapp)
    fd.set('site', site)
    fd.set('pessoa_contato', pessoaContato)
    fd.set('cargo_contato', cargoContato)
    for (const [prefixo, e] of [['endereco', endereco], ['entrega', enderecoEntrega]] as const) {
      fd.set(`${prefixo}_cep`, e.cep ?? '')
      fd.set(`${prefixo}_logradouro`, e.logradouro ?? '')
      fd.set(`${prefixo}_numero`, e.numero ?? '')
      fd.set(`${prefixo}_complemento`, e.complemento ?? '')
      fd.set(`${prefixo}_bairro`, e.bairro ?? '')
      fd.set(`${prefixo}_cidade`, e.cidade ?? '')
      fd.set(`${prefixo}_uf`, e.uf ?? '')
      fd.set(`${prefixo}_codigo_ibge`, e.codigo_ibge ?? '')
    }
    fd.set('entrega_mesmo_endereco', String(mesmoEnderecoEntrega))
    fd.set('pix', pix)
    fd.set('banco', banco)
    fd.set('agencia', agencia)
    fd.set('conta', conta)
    fd.set('tipo_conta', tipoConta)
    fd.set('como_conheceu', comoConheceu)
    fd.set('lgpd_autorizado', String(lgpdAutorizado))
    fd.set('observacao', observacao)

    const r = editando ? await updateContactAction(contact!.id, fd) : await createContactAction(companyId, fd)
    setSalvando(false)
    if ('error' in r && r.error) { toast.error(r.error); return }
    toast(editando ? 'Contato atualizado.' : 'Contato cadastrado.')
    const id = editando ? contact!.id : ('id' in r ? r.id : null)
    router.push(id ? `/operacional/contatos/${id}` : '/operacional/contatos')
    router.refresh()
  }

  const titulo = editando ? 'Editar contato' : 'Novo contato'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Contatos</h1>
        <Breadcrumb current={editando ? 'Editar' : undefined} segmentLabels={editando ? { [contact!.id]: contact!.nome } : undefined} />
      </div>

      <div>
        <button type="button" onClick={() => router.push(voltarPara)} className="inline-flex items-center gap-1 text-sm mb-2 hover:underline" style={{ color: 'var(--color-text-secondary)' }}>
          <Icon name="chevron-left" size={14} /> Voltar para <b>{editando ? contact!.nome : 'Contatos'}</b>
        </button>
        <h2 className="text-2xl font-extrabold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{titulo}</h2>
        <p className="text-sm max-w-[700px]" style={{ color: 'var(--color-text-muted)' }}>
          {editando ? 'Editando o cadastro do contato.' : 'Cadastro de novo contato.'} Campos com * são obrigatórios. Quanto mais completo o cadastro, menos você digita nos pedidos e nas notas.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <Secao titulo="Identificação" descricao="Quem é este contato. A foto ajuda a equipe a reconhecer o cadastro.">
          <div className="flex items-center gap-4">
            {fotoPreview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={fotoPreview} alt="Foto do contato" className="w-14 h-14 rounded-full object-cover border shrink-0" style={{ borderColor: 'var(--color-bg-surface)' }} />
            ) : (
              <div className="w-14 h-14 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: 'var(--color-bg-surface)', color: 'var(--color-text-muted)' }}>
                <Icon name={tipo === 'PJ' ? 'briefcase' : 'user'} size={22} />
              </div>
            )}
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-3">
                <label className="cursor-pointer text-sm px-4 py-2 rounded-lg border transition-colors hover:bg-gray-50" style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-secondary)' }}>
                  {fotoPreview ? 'Trocar foto' : 'Adicionar foto'}
                  <input
                    ref={fotoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) setFotoPreview(URL.createObjectURL(f))
                    }}
                  />
                </label>
                {fotoPreview && (
                  <button type="button" onClick={() => { setFotoPreview(null); if (fotoInputRef.current) fotoInputRef.current.value = '' }} className="text-sm hover:underline" style={{ color: 'var(--color-text-muted)' }}>
                    Remover
                  </button>
                )}
              </div>
              <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Foto ou logotipo. JPG, PNG ou WebP.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Escolha id="contato-tipo" label="Tipo de pessoa *" value={tipo} onChange={trocarTipo}
              options={[{ value: 'PF', label: 'Pessoa física' }, { value: 'PJ', label: 'Pessoa jurídica' }] as const} />
            <Escolha id="contato-papel" label="Papel *" value={papel} onChange={setPapel} options={PAPEIS} />
            <div className="sm:col-span-2">
              <Input
                id="contato-nome"
                label={tipo === 'PF' ? 'Nome completo *' : 'Razão social *'}
                value={nome}
                onChange={(e) => { setNome(e.target.value); if (erroNome) setErroNome('') }}
                error={erroNome || undefined}
                required
              />
            </div>
            {tipo === 'PJ' && (
              <Input id="contato-fantasia" label="Nome fantasia" hint="Como o cliente é conhecido." value={nomeFantasia} onChange={(e) => setNomeFantasia(e.target.value)} />
            )}
            <Input
              id="contato-doc"
              label={tipo === 'PF' ? 'CPF' : 'CNPJ'}
              hint="Necessário para emitir nota fiscal."
              value={cpfCnpj}
              onChange={(e) => setCpfCnpj(tipo === 'PF' ? maskCPF(e.target.value) : maskCNPJ(e.target.value))}
              placeholder={tipo === 'PF' ? '000.000.000-00' : '00.000.000/0000-00'}
              inputMode="numeric"
            />
            <Input
              id="contato-nascimento"
              label={tipo === 'PF' ? 'Data de nascimento' : 'Data de abertura'}
              hint="Serve para avisos e campanhas."
              type="date"
              value={dataNascimentoAbertura}
              onChange={(e) => setDataNascimentoAbertura(e.target.value)}
            />
          </div>
        </Secao>

        <Secao titulo="Contato" descricao="Como falar com a pessoa ou empresa.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input id="contato-email" label="E-mail principal" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@exemplo.com" />
            <Input id="contato-email-notas" label="E-mail para envio de notas" type="email" hint="Se ficar vazio, usa o principal." value={emailNotas} onChange={(e) => setEmailNotas(e.target.value)} />
            <Input id="contato-telefone" label="Telefone" value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="(11) 99999-9999" />
            <Input id="contato-whatsapp" label="WhatsApp" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="(11) 99999-9999" />
            <Input id="contato-site" label="Site ou Instagram" value={site} onChange={(e) => setSite(e.target.value)} placeholder="https://..." />
            {tipo === 'PJ' && <>
              <Input id="contato-pessoa" label="Pessoa de contato" value={pessoaContato} onChange={(e) => setPessoaContato(e.target.value)} />
              <Input id="contato-cargo" label="Cargo da pessoa de contato" value={cargoContato} onChange={(e) => setCargoContato(e.target.value)} />
            </>}
          </div>
        </Secao>

        <Secao titulo="Endereço" descricao="Usado na cobrança e na nota fiscal. Digite o CEP para preencher o resto.">
          <CamposEndereco prefixo="endereco" endereco={endereco} onChange={setEndereco} />
          <label className="flex items-center gap-2 text-sm cursor-pointer" style={labelSty}>
            <input type="checkbox" checked={mesmoEnderecoEntrega} onChange={(e) => setMesmoEnderecoEntrega(e.target.checked)} />
            Entrega no mesmo endereço
          </label>
          {!mesmoEnderecoEntrega && (
            <div className="flex flex-col gap-3">
              <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>Endereço de entrega</p>
              <CamposEndereco prefixo="entrega" endereco={enderecoEntrega} onChange={setEnderecoEntrega} />
            </div>
          )}
        </Secao>

        <Secao titulo="Pagamento" descricao="Dados para pagar ou receber deste contato.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input id="contato-pix" label="Chave PIX" value={pix} onChange={(e) => setPix(e.target.value)} />
            <Input id="contato-banco" label="Banco" value={banco} onChange={(e) => setBanco(e.target.value)} />
            <Input id="contato-agencia" label="Agência" value={agencia} onChange={(e) => setAgencia(e.target.value)} />
            <Input id="contato-conta" label="Conta" value={conta} onChange={(e) => setConta(e.target.value)} />
            <div className="flex flex-col gap-1">
              <label htmlFor="contato-tipo-conta" className="text-sm font-medium" style={labelSty}>Tipo de conta</label>
              <select id="contato-tipo-conta" value={tipoConta} onChange={(e) => setTipoConta(e.target.value)} className={fieldCls} style={fieldSty}>
                <option value="">Não informado</option>
                <option value="corrente">Conta corrente</option>
                <option value="poupanca">Conta poupança</option>
              </select>
            </div>
          </div>
        </Secao>

        <Secao titulo="Observações" descricao="Anotações internas e autorização de contato.">
          <Input id="contato-como-conheceu" label="Como conheceu a empresa" hint="Exemplo: indicação, Instagram, passou na loja." value={comoConheceu} onChange={(e) => setComoConheceu(e.target.value)} />
          <div className="flex flex-col gap-1">
            <label htmlFor="contato-observacao" className="text-sm font-medium" style={labelSty}>Observações internas</label>
            <textarea id="contato-observacao" value={observacao} onChange={(e) => setObservacao(e.target.value)} rows={3} className={areaCls} style={fieldSty} />
          </div>
          <label className="flex items-start gap-2 text-sm cursor-pointer" style={labelSty}>
            <input type="checkbox" className="mt-0.5" checked={lgpdAutorizado} onChange={(e) => setLgpdAutorizado(e.target.checked)} />
            <span>
              O contato autorizou receber e-mail e WhatsApp
              <span className="block text-xs" style={{ color: 'var(--color-text-muted)' }}>Necessário para enviar a pesquisa de satisfação e cobranças (LGPD).</span>
            </span>
          </label>
        </Secao>

        <div className="flex justify-end gap-2 pb-4">
          <Button type="button" variant="secondary" onClick={() => router.push(voltarPara)} disabled={salvando}>Cancelar</Button>
          <Button type="submit" loading={salvando}>Salvar</Button>
        </div>
      </form>
    </div>
  )
}
