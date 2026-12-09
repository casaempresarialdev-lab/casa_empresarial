'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { createContactAction, updateContactAction } from '../actions'
import type { Contact, Endereco } from '../queries'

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
  { value: 'ambos', label: 'Os dois' },
] as const

interface Props {
  open: boolean
  onClose: () => void
  companyId: string
  contact: Contact | null
}

const sectionTitle = { color: 'var(--color-primary-darker)', fontSize: '0.8rem', fontWeight: 600, marginBottom: 12, paddingBottom: 6, borderBottom: '1px solid var(--color-bg-surface)' }
const labelStyle = { color: 'var(--color-text-secondary)', fontSize: '0.75rem', fontWeight: 500, marginBottom: 4, display: 'block' }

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

function CampoEndereco({ endereco, onChange }: { endereco: Endereco; onChange: (e: Endereco) => void }) {
  const [buscando, setBuscando] = useState(false)

  async function handleCepBlur() {
    const parcial = await buscarCep(endereco.cep ?? '')
    setBuscando(false)
    if (parcial) onChange({ ...endereco, ...parcial })
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label style={labelStyle}>CEP</label>
          <Input
            value={endereco.cep ?? ''} inputMode="numeric" placeholder="00000-000"
            onChange={(e) => onChange({ ...endereco, cep: maskCep(e.target.value) })}
            onBlur={() => { setBuscando(true); handleCepBlur() }}
          />
          {buscando && <p className="text-xs mt-1" style={{ color: 'var(--color-text-muted)' }}>Buscando...</p>}
        </div>
        <div className="col-span-2">
          <label style={labelStyle}>Logradouro</label>
          <Input value={endereco.logradouro ?? ''} onChange={(e) => onChange({ ...endereco, logradouro: e.target.value })} />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Input value={endereco.numero ?? ''} placeholder="Número" onChange={(e) => onChange({ ...endereco, numero: e.target.value })} />
        <Input value={endereco.complemento ?? ''} placeholder="Complemento" onChange={(e) => onChange({ ...endereco, complemento: e.target.value })} />
        <Input value={endereco.bairro ?? ''} placeholder="Bairro" onChange={(e) => onChange({ ...endereco, bairro: e.target.value })} />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div className="col-span-2">
          <Input value={endereco.cidade ?? ''} placeholder="Cidade" onChange={(e) => onChange({ ...endereco, cidade: e.target.value })} />
        </div>
        <Input value={endereco.uf ?? ''} placeholder="UF" maxLength={2} onChange={(e) => onChange({ ...endereco, uf: e.target.value.toUpperCase() })} />
      </div>
    </div>
  )
}

export function ModalContato({ open, onClose, companyId, contact }: Props) {
  const router = useRouter()
  const isEdit = !!contact
  const fotoInputRef = useRef<HTMLInputElement>(null)

  const [nome, setNome] = useState('')
  const [nomeFantasia, setNomeFantasia] = useState('')
  const [tipo, setTipo] = useState<'PF' | 'PJ'>('PF')
  const [papel, setPapel] = useState<'cliente' | 'fornecedor' | 'ambos'>('ambos')
  const [cpfCnpj, setCpfCnpj] = useState('')
  const [dataNascimentoAbertura, setDataNascimentoAbertura] = useState('')
  const [email, setEmail] = useState('')
  const [emailNotas, setEmailNotas] = useState('')
  const [telefone, setTelefone] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [site, setSite] = useState('')
  const [pessoaContato, setPessoaContato] = useState('')
  const [cargoContato, setCargoContato] = useState('')
  const [endereco, setEndereco] = useState<Endereco>(ENDERECO_VAZIO)
  const [mesmoEnderecoEntrega, setMesmoEnderecoEntrega] = useState(true)
  const [enderecoEntrega, setEnderecoEntrega] = useState<Endereco>(ENDERECO_VAZIO)
  const [pix, setPix] = useState('')
  const [banco, setBanco] = useState('')
  const [agencia, setAgencia] = useState('')
  const [conta, setConta] = useState('')
  const [tipoConta, setTipoConta] = useState('')
  const [comoConheceu, setComoConheceu] = useState('')
  const [lgpdAutorizado, setLgpdAutorizado] = useState(false)
  const [observacao, setObservacao] = useState('')
  const [fotoPreview, setFotoPreview] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setNome(contact?.nome ?? '')
      setNomeFantasia(contact?.nome_fantasia ?? '')
      setTipo((contact?.tipo as 'PF' | 'PJ') ?? 'PF')
      setPapel(contact?.papel ?? 'ambos')
      const doc = contact?.cpf_cnpj ?? ''
      setCpfCnpj(doc ? (contact?.tipo === 'PJ' ? maskCNPJ(doc) : maskCPF(doc)) : '')
      setDataNascimentoAbertura(contact?.data_nascimento_abertura?.slice(0, 10) ?? '')
      setEmail(contact?.email ?? '')
      setEmailNotas(contact?.email_notas ?? '')
      setTelefone(contact?.telefone ?? '')
      setWhatsapp(contact?.whatsapp ?? '')
      setSite(contact?.site ?? '')
      setPessoaContato(contact?.pessoa_contato ?? '')
      setCargoContato(contact?.cargo_contato ?? '')
      setEndereco(contact?.endereco ?? ENDERECO_VAZIO)
      setMesmoEnderecoEntrega(!contact?.endereco_entrega)
      setEnderecoEntrega(contact?.endereco_entrega ?? ENDERECO_VAZIO)
      setPix(contact?.pix ?? '')
      setBanco(contact?.dados_bancarios?.banco ?? '')
      setAgencia(contact?.dados_bancarios?.agencia ?? '')
      setConta(contact?.dados_bancarios?.conta ?? '')
      setTipoConta(contact?.dados_bancarios?.tipo_conta ?? '')
      setComoConheceu(contact?.como_conheceu ?? '')
      setLgpdAutorizado(contact?.lgpd_autorizado ?? false)
      setObservacao(contact?.observacao ?? '')
      setFotoPreview(contact?.foto_url ?? null)
      if (fotoInputRef.current) fotoInputRef.current.value = ''
      setError('')
    }
  }, [open, contact])

  function handleDocChange(v: string) {
    setCpfCnpj(tipo === 'PF' ? maskCPF(v) : maskCNPJ(v))
  }

  function handleTipoChange(t: 'PF' | 'PJ') {
    setTipo(t)
    setCpfCnpj('')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const fd = new FormData()
    const fotoFile = fotoInputRef.current?.files?.[0]
    if (fotoFile) fd.set('foto_file', fotoFile)
    fd.set('nome', nome)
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
    fd.set('endereco_cep', endereco.cep ?? '')
    fd.set('endereco_logradouro', endereco.logradouro ?? '')
    fd.set('endereco_numero', endereco.numero ?? '')
    fd.set('endereco_complemento', endereco.complemento ?? '')
    fd.set('endereco_bairro', endereco.bairro ?? '')
    fd.set('endereco_cidade', endereco.cidade ?? '')
    fd.set('endereco_uf', endereco.uf ?? '')
    fd.set('endereco_codigo_ibge', endereco.codigo_ibge ?? '')
    fd.set('entrega_mesmo_endereco', String(mesmoEnderecoEntrega))
    fd.set('entrega_cep', enderecoEntrega.cep ?? '')
    fd.set('entrega_logradouro', enderecoEntrega.logradouro ?? '')
    fd.set('entrega_numero', enderecoEntrega.numero ?? '')
    fd.set('entrega_complemento', enderecoEntrega.complemento ?? '')
    fd.set('entrega_bairro', enderecoEntrega.bairro ?? '')
    fd.set('entrega_cidade', enderecoEntrega.cidade ?? '')
    fd.set('entrega_uf', enderecoEntrega.uf ?? '')
    fd.set('entrega_codigo_ibge', enderecoEntrega.codigo_ibge ?? '')
    fd.set('pix', pix)
    fd.set('banco', banco)
    fd.set('agencia', agencia)
    fd.set('conta', conta)
    fd.set('tipo_conta', tipoConta)
    fd.set('como_conheceu', comoConheceu)
    fd.set('lgpd_autorizado', String(lgpdAutorizado))
    fd.set('observacao', observacao)

    const result = isEdit
      ? await updateContactAction(contact.id, fd)
      : await createContactAction(companyId, fd)

    setLoading(false)
    if ('error' in result) { setError(result.error ?? 'Erro'); return }
    router.refresh()
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Editar contato' : 'Novo contato'}
      className="sm:max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Foto */}
        <div className="flex items-center gap-4">
          {fotoPreview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={fotoPreview} alt="Preview" className="w-14 h-14 rounded-full object-cover border flex-shrink-0" style={{ borderColor: 'var(--color-bg-surface)' }} />
          ) : (
            <div className="w-14 h-14 rounded-full border flex items-center justify-center text-xl flex-shrink-0" style={{ borderColor: 'var(--color-bg-surface)', backgroundColor: 'var(--color-bg-surface)' }}>
              {tipo === 'PJ' ? '🏢' : '👤'}
            </div>
          )}
          <div className="flex items-center gap-3">
            <label className="cursor-pointer text-sm px-4 py-2 rounded-lg border transition-colors hover:bg-gray-50" style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-secondary)' }}>
              {fotoPreview ? 'Trocar foto' : 'Selecionar foto'}
              <input
                ref={fotoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={e => {
                  const f = e.target.files?.[0]
                  if (f) setFotoPreview(URL.createObjectURL(f))
                }}
              />
            </label>
            {fotoPreview && (
              <button
                type="button"
                onClick={() => { setFotoPreview(null); if (fotoInputRef.current) fotoInputRef.current.value = '' }}
                className="text-sm hover:underline"
                style={{ color: 'var(--color-text-muted)' }}
              >
                Remover
              </button>
            )}
          </div>
        </div>

        {/* Tipo PF / PJ */}
        <div className="flex gap-2">
          {(['PF', 'PJ'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => handleTipoChange(t)}
              className="flex-1 py-2 rounded-lg text-sm font-medium border transition-colors"
              style={{
                backgroundColor: tipo === t ? 'var(--color-primary)' : 'white',
                borderColor: tipo === t ? 'var(--color-primary-dark)' : 'var(--color-bg-surface)',
                color: tipo === t ? 'var(--color-primary-darker)' : 'var(--color-text-secondary)',
              }}
            >
              {t === 'PF' ? 'Pessoa Física' : 'Pessoa Jurídica'}
            </button>
          ))}
        </div>

        {/* Papel: cliente / fornecedor / os dois */}
        <div>
          <label style={labelStyle}>É cliente ou fornecedor?</label>
          <div className="flex gap-2">
            {PAPEIS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setPapel(p.value)}
                className="flex-1 py-2 rounded-lg text-sm font-medium border transition-colors"
                style={{
                  backgroundColor: papel === p.value ? 'var(--color-primary)' : 'white',
                  borderColor: papel === p.value ? 'var(--color-primary-dark)' : 'var(--color-bg-surface)',
                  color: papel === p.value ? 'var(--color-primary-darker)' : 'var(--color-text-secondary)',
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Identificação */}
        <div>
          <p style={sectionTitle}>Identificação</p>
          <div className="space-y-3">
            <Input
              label="Nome *"
              value={nome}
              onChange={e => setNome(e.target.value)}
              placeholder={tipo === 'PF' ? 'Nome completo' : 'Razão social'}
              required
            />
            {tipo === 'PJ' && (
              <Input label="Nome fantasia" value={nomeFantasia} onChange={(e) => setNomeFantasia(e.target.value)} />
            )}
            <div className="grid grid-cols-2 gap-3">
              <Input
                label={tipo === 'PF' ? 'CPF' : 'CNPJ'}
                value={cpfCnpj}
                onChange={e => handleDocChange(e.target.value)}
                placeholder={tipo === 'PF' ? '000.000.000-00' : '00.000.000/0000-00'}
                inputMode="numeric"
              />
              <Input
                label={tipo === 'PF' ? 'Nascimento' : 'Abertura'}
                type="date"
                value={dataNascimentoAbertura}
                onChange={(e) => setDataNascimentoAbertura(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Contato */}
        <div>
          <p style={sectionTitle}>Contato</p>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Input label="E-mail" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="email@exemplo.com" />
              <Input label="E-mail para notas" type="email" value={emailNotas} onChange={(e) => setEmailNotas(e.target.value)} placeholder="opcional, se for diferente" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Telefone" value={telefone} onChange={e => setTelefone(e.target.value)} placeholder="(11) 99999-9999" />
              <Input label="WhatsApp" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="(11) 99999-9999" />
            </div>
            <Input label="Site" value={site} onChange={(e) => setSite(e.target.value)} placeholder="https://..." />
            {tipo === 'PJ' && (
              <div className="grid grid-cols-2 gap-3">
                <Input label="Pessoa de contato" value={pessoaContato} onChange={(e) => setPessoaContato(e.target.value)} />
                <Input label="Cargo" value={cargoContato} onChange={(e) => setCargoContato(e.target.value)} />
              </div>
            )}
          </div>
        </div>

        {/* Endereço */}
        <div>
          <p style={sectionTitle}>Endereço</p>
          <CampoEndereco endereco={endereco} onChange={setEndereco} />

          <label className="flex items-center gap-2 text-sm cursor-pointer mt-3" style={{ color: 'var(--color-text-secondary)' }}>
            <input type="checkbox" checked={mesmoEnderecoEntrega} onChange={(e) => setMesmoEnderecoEntrega(e.target.checked)} />
            Entrega no mesmo endereço
          </label>

          {!mesmoEnderecoEntrega && (
            <div className="mt-3">
              <p className="text-xs font-medium mb-2" style={{ color: 'var(--color-text-muted)' }}>Endereço de entrega</p>
              <CampoEndereco endereco={enderecoEntrega} onChange={setEnderecoEntrega} />
            </div>
          )}
        </div>

        {/* Financeiro */}
        <div>
          <p style={sectionTitle}>Financeiro</p>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Input label="Chave PIX" value={pix} onChange={(e) => setPix(e.target.value)} />
              <Input label="Como conheceu" value={comoConheceu} onChange={(e) => setComoConheceu(e.target.value)} placeholder="Indicação, Instagram..." />
            </div>
            <div className="grid grid-cols-4 gap-3">
              <div className="col-span-2">
                <Input label="Banco" value={banco} onChange={(e) => setBanco(e.target.value)} />
              </div>
              <Input label="Agência" value={agencia} onChange={(e) => setAgencia(e.target.value)} />
              <Input label="Conta" value={conta} onChange={(e) => setConta(e.target.value)} />
            </div>
            <select
              value={tipoConta}
              onChange={(e) => setTipoConta(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border text-sm"
              style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
            >
              <option value="">Tipo de conta (opcional)</option>
              <option value="corrente">Conta corrente</option>
              <option value="poupanca">Conta poupança</option>
            </select>
          </div>
        </div>

        {/* Observações */}
        <div>
          <p style={sectionTitle}>Observações</p>
          <div className="space-y-3">
            <textarea
              value={observacao}
              onChange={e => setObservacao(e.target.value)}
              rows={3}
              placeholder="Informações adicionais..."
              className="w-full rounded-lg border px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]"
              style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
            />
            <label className="flex items-center gap-2 text-sm cursor-pointer" style={{ color: 'var(--color-text-secondary)' }}>
              <input type="checkbox" checked={lgpdAutorizado} onChange={(e) => setLgpdAutorizado(e.target.checked)} />
              Autorizou o uso dos dados (LGPD)
            </label>
          </div>
        </div>

        {error && (
          <p className="text-sm p-3 rounded-lg bg-red-50" style={{ color: 'var(--color-error)' }}>{error}</p>
        )}

        <div className="flex gap-3 pt-1">
          <Button type="button" variant="ghost" className="flex-1" onClick={onClose}>Cancelar</Button>
          <Button type="submit" loading={loading} className="flex-1">
            {isEdit ? 'Salvar' : 'Criar contato'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
