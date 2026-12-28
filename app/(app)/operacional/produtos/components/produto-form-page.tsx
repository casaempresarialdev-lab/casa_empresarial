'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Breadcrumb } from '@/components/layout/breadcrumb'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { toast } from '@/lib/toast'
import { createProductAction, updateProductAction } from '../actions'
import type { Product } from '../queries'

// Cadastro do produto ou serviço em página inteira (protótipo: "← Voltar", seções em cartões com
// título e explicação, Salvar e Cancelar no fim). Substitui o antigo modal, com os mesmos campos.

const UNIDADES = ['un', 'kg', 'g', 'l', 'ml', 'm', 'cm', 'cx', 'pc', 'par', 'pct', 'h']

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

function Lista({ id, label, value, onChange, children, hint }: { id: string; label: string; value: string; onChange: (v: string) => void; children: React.ReactNode; hint?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium" style={labelSty}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={fieldCls} style={fieldSty}>{children}</select>
      {hint && <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{hint}</p>}
    </div>
  )
}

const txt = (v: number | null | undefined) => (v === null || v === undefined ? '' : String(v))

interface Props {
  companyId: string
  product: Product | null
  fornecedores: { id: string; nome: string }[]
}

export function ProdutoFormPage({ companyId, product: p, fornecedores }: Props) {
  const router = useRouter()
  const editando = !!p
  const voltarPara = editando ? `/operacional/produtos/${p!.id}` : '/operacional/produtos'
  const fotoInputRef = useRef<HTMLInputElement>(null)

  const [tipo, setTipo] = useState<'produto' | 'servico'>(p?.tipo ?? 'produto')
  const [fotoPreview, setFotoPreview] = useState<string | null>(p?.foto_url ?? null)
  const [nome, setNome] = useState(p?.nome ?? '')
  const [descricao, setDescricao] = useState(p?.descricao ?? '')
  const [sku, setSku] = useState(p?.sku ?? '')
  const [codigoBarras, setCodigoBarras] = useState(p?.codigo_barras ?? '')
  const [categoria, setCategoria] = useState(p?.categoria ?? '')
  const [marca, setMarca] = useState(p?.marca ?? '')
  const [precoVenda, setPrecoVenda] = useState(txt(p?.preco_venda))
  const [precoCusto, setPrecoCusto] = useState(txt(p?.preco_custo))
  const [precoPromocional, setPrecoPromocional] = useState(txt(p?.preco_promocional))
  const [estoqueAtual, setEstoqueAtual] = useState(p ? String(p.estoque_atual) : '0')
  const [estoqueMinimo, setEstoqueMinimo] = useState(p ? String(p.estoque_minimo) : '0')
  const [unidadeMedida, setUnidadeMedida] = useState(p?.unidade_medida ?? 'un')
  const [controleEstoque, setControleEstoque] = useState(p?.controle_estoque ?? true)
  const [localEstoque, setLocalEstoque] = useState(p?.local_estoque ?? '')
  const [validade, setValidade] = useState(p?.validade?.slice(0, 10) ?? '')
  const [prazoReposicaoDias, setPrazoReposicaoDias] = useState(txt(p?.prazo_reposicao_dias))
  const [fornecedorPrincipalId, setFornecedorPrincipalId] = useState(p?.fornecedor_principal_id ?? '')
  const [pesoKg, setPesoKg] = useState(txt(p?.peso_kg))
  const [alturaCm, setAlturaCm] = useState(txt(p?.altura_cm))
  const [larguraCm, setLarguraCm] = useState(txt(p?.largura_cm))
  const [profundidadeCm, setProfundidadeCm] = useState(txt(p?.profundidade_cm))
  const [tipoFiscal, setTipoFiscal] = useState(p?.tipo_fiscal ?? '')
  const [origem, setOrigem] = useState(p?.origem ?? '')
  const [ncm, setNcm] = useState(p?.ncm ?? '')
  const [cest, setCest] = useState(p?.cest ?? '')
  const [cfop, setCfop] = useState(p?.cfop ?? '')
  const [csosn, setCsosn] = useState(p?.csosn ?? '')
  const [salvando, setSalvando] = useState(false)
  const [erroNome, setErroNome] = useState('')

  const ehProduto = tipo === 'produto'

  // Mesma conta do banco (coluna margem): (venda − custo) ÷ custo
  const margem = (() => {
    const pv = parseFloat(precoVenda.replace(',', '.'))
    const pc = parseFloat(precoCusto.replace(',', '.'))
    return !isNaN(pv) && !isNaN(pc) && pc > 0 ? (((pv - pc) / pc) * 100).toFixed(1).replace('.', ',') + '%' : '—'
  })()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!nome.trim()) {
      setErroNome('Campo obrigatório.')
      document.getElementById('produto-nome')?.focus()
      return
    }
    setSalvando(true)

    const fd = new FormData()
    const fotoFile = fotoInputRef.current?.files?.[0]
    if (fotoFile) fd.set('foto_file', fotoFile)
    const campos: Record<string, string> = {
      nome: nome.trim(), tipo, descricao, sku, codigo_barras: codigoBarras, categoria, marca,
      preco_venda: precoVenda, preco_custo: precoCusto, preco_promocional: precoPromocional,
      estoque_atual: estoqueAtual, estoque_minimo: estoqueMinimo, unidade_medida: unidadeMedida,
      controle_estoque: String(controleEstoque), local_estoque: localEstoque, validade,
      prazo_reposicao_dias: prazoReposicaoDias, fornecedor_principal_id: fornecedorPrincipalId,
      peso_kg: pesoKg, altura_cm: alturaCm, largura_cm: larguraCm, profundidade_cm: profundidadeCm,
      tipo_fiscal: tipoFiscal, ncm, origem, cest, cfop, csosn,
    }
    for (const [k, v] of Object.entries(campos)) fd.set(k, v)

    const r = editando ? await updateProductAction(p!.id, fd) : await createProductAction(companyId, fd)
    setSalvando(false)
    if ('error' in r && r.error) { toast.error(r.error); return }
    toast(editando ? 'Cadastro atualizado.' : 'Item cadastrado.')
    const id = editando ? p!.id : ('id' in r ? r.id : null)
    router.push(id ? `/operacional/produtos/${id}` : '/operacional/produtos')
    router.refresh()
  }

  const nomeTipo = ehProduto ? 'produto' : 'serviço'
  const titulo = editando ? `Editar ${nomeTipo}` : `Novo ${nomeTipo}`

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-3xl font-extrabold animate-enter" style={{ fontFamily: 'Manrope', color: 'var(--color-brand)' }}>Produtos e Serviços</h1>
        <Breadcrumb current={editando ? 'Editar' : undefined} segmentLabels={editando ? { [p!.id]: p!.nome } : undefined} />
      </div>

      <div>
        <button type="button" onClick={() => router.push(voltarPara)} className="inline-flex items-center gap-1 text-sm mb-2 hover:underline" style={{ color: 'var(--color-text-secondary)' }}>
          <Icon name="chevron-left" size={14} /> Voltar para <b>{editando ? p!.nome : 'Produtos e Serviços'}</b>
        </button>
        <h2 className="text-2xl font-extrabold" style={{ fontFamily: 'Manrope', color: 'var(--color-text-primary)' }}>{titulo}</h2>
        <p className="text-sm max-w-[700px]" style={{ color: 'var(--color-text-muted)' }}>
          {editando ? `Editando o cadastro do ${nomeTipo}.` : `Cadastro de novo ${nomeTipo}.`} Campos com * são obrigatórios. Quanto mais completo o cadastro, menos você digita nos pedidos e nas notas.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {ehProduto && (
          <Secao titulo="Foto" descricao="A foto aparece na lista e ajuda a reconhecer o produto.">
            <div className="flex items-center gap-4">
              {fotoPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={fotoPreview} alt="Foto do produto" className="w-20 h-20 rounded-xl object-cover border shrink-0" style={{ borderColor: 'var(--color-bg-surface)' }} />
              ) : (
                <div className="w-20 h-20 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: 'var(--color-bg-surface)', color: 'var(--color-text-muted)' }}>
                  <Icon name="briefcase" size={24} />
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
                <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>JPG, PNG ou WebP, até 5 MB.</p>
              </div>
            </div>
          </Secao>
        )}

        <Secao titulo="Identificação" descricao={ehProduto ? 'O que é o produto e como encontrá-lo.' : 'Só o necessário para o serviço.'}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Lista id="produto-tipo" label="Tipo de cadastro *" value={tipo} onChange={(v) => setTipo(v as 'produto' | 'servico')}
              hint="Serviço tem menos campos e não controla estoque.">
              <option value="produto">Produto</option>
              <option value="servico">Serviço</option>
            </Lista>
            <Input
              id="produto-nome"
              label={ehProduto ? 'Nome do produto *' : 'Nome do serviço *'}
              value={nome}
              onChange={(e) => { setNome(e.target.value); if (erroNome) setErroNome('') }}
              error={erroNome || undefined}
              required
            />
            <div className="flex flex-col gap-1 sm:col-span-2">
              <label htmlFor="produto-descricao" className="text-sm font-medium" style={labelSty}>Descrição</label>
              <textarea id="produto-descricao" value={descricao} onChange={(e) => setDescricao(e.target.value)} rows={3} className={areaCls} style={fieldSty} />
            </div>
            <Input id="produto-categoria" label="Categoria" value={categoria} onChange={(e) => setCategoria(e.target.value)} placeholder="Ex.: Alimentos, Insumos" />
            <Input id="produto-marca" label="Marca" value={marca} onChange={(e) => setMarca(e.target.value)} />
            {ehProduto && <>
              <Input id="produto-sku" label="SKU ou código interno" value={sku} onChange={(e) => setSku(e.target.value)} placeholder="Ex.: PROD-001" />
              <Input id="produto-cb" label="Código de barras (GTIN/EAN)" value={codigoBarras} onChange={(e) => setCodigoBarras(e.target.value)} />
              <Lista id="produto-unidade" label="Unidade de medida" value={unidadeMedida} onChange={setUnidadeMedida}>
                {UNIDADES.map((u) => <option key={u} value={u}>{u}</option>)}
              </Lista>
            </>}
          </div>
        </Secao>

        <Secao titulo="Preços" descricao="O custo mostra o lucro real de cada venda.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input id="produto-custo" label="Preço de custo (R$)" hint="Exemplo: 11,50." value={precoCusto} onChange={(e) => setPrecoCusto(e.target.value)} inputMode="decimal" />
            <Input id="produto-venda" label="Preço de venda (R$)" value={precoVenda} onChange={(e) => setPrecoVenda(e.target.value)} inputMode="decimal" />
            <Input id="produto-promo" label="Preço promocional (R$)" value={precoPromocional} onChange={(e) => setPrecoPromocional(e.target.value)} inputMode="decimal" />
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium" style={labelSty}>Margem</span>
              <div className="h-10 flex items-center rounded-lg px-3 text-sm font-semibold" style={{ backgroundColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}>{margem}</div>
              <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Calculada: (venda − custo) ÷ custo.</p>
            </div>
          </div>
        </Secao>

        {ehProduto && (
          <Secao titulo="Estoque" descricao="Controle de saldo e reposição.">
            <label className="flex items-start gap-2 text-sm cursor-pointer" style={labelSty}>
              <input type="checkbox" className="mt-0.5" checked={controleEstoque} onChange={(e) => setControleEstoque(e.target.checked)} />
              <span>
                Controlar estoque deste produto
                <span className="block text-xs" style={{ color: 'var(--color-text-muted)' }}>Desligue para itens vendidos sem controle de saldo.</span>
              </span>
            </label>
            {controleEstoque && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input id="produto-est" label="Estoque atual" type="number" min="0" value={estoqueAtual} onChange={(e) => setEstoqueAtual(e.target.value)} />
                <Input id="produto-min" label="Estoque mínimo" hint="Abaixo disso o produto aparece como estoque baixo." type="number" min="0" value={estoqueMinimo} onChange={(e) => setEstoqueMinimo(e.target.value)} />
                <Input id="produto-local" label="Local no estoque" hint="Prateleira, câmara fria, depósito." value={localEstoque} onChange={(e) => setLocalEstoque(e.target.value)} />
                <Input id="produto-validade" label="Validade" type="date" value={validade} onChange={(e) => setValidade(e.target.value)} />
                <Lista id="produto-forn" label="Fornecedor principal" value={fornecedorPrincipalId} onChange={setFornecedorPrincipalId} hint="Usado na sugestão de pedido de compra.">
                  <option value="">Sem fornecedor</option>
                  {fornecedores.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
                </Lista>
                <Input id="produto-reposicao" label="Prazo de reposição (dias)" type="number" min="0" value={prazoReposicaoDias} onChange={(e) => setPrazoReposicaoDias(e.target.value)} />
              </div>
            )}
          </Secao>
        )}

        {ehProduto && (
          <Secao titulo="Peso e dimensões" descricao="Da embalagem pronta. Úteis para frete e transporte.">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input id="produto-peso" label="Peso (kg)" value={pesoKg} onChange={(e) => setPesoKg(e.target.value)} inputMode="decimal" />
              <Input id="produto-altura" label="Altura (cm)" value={alturaCm} onChange={(e) => setAlturaCm(e.target.value)} inputMode="decimal" />
              <Input id="produto-largura" label="Largura (cm)" value={larguraCm} onChange={(e) => setLarguraCm(e.target.value)} inputMode="decimal" />
              <Input id="produto-prof" label="Profundidade (cm)" value={profundidadeCm} onChange={(e) => setProfundidadeCm(e.target.value)} inputMode="decimal" />
            </div>
          </Secao>
        )}

        <Secao titulo="Dados fiscais (Simples Nacional)" descricao="Necessários para emitir nota. Confira com seu contador.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Lista id="produto-tipo-fiscal" label="Tipo fiscal" value={tipoFiscal} onChange={setTipoFiscal}>
              <option value="">Não informado</option>
              <option value="mercadoria">Mercadoria</option>
              <option value="servico">Serviço</option>
              <option value="materia_prima">Matéria-prima</option>
              <option value="produto_acabado">Produto acabado</option>
            </Lista>
            <Lista id="produto-origem" label="Origem da mercadoria" value={origem} onChange={setOrigem}>
              <option value="">Não informado</option>
              <option value="nacional">Nacional</option>
              <option value="importado">Importado</option>
            </Lista>
            <Input id="produto-ncm" label="NCM" hint="8 dígitos." value={ncm} onChange={(e) => setNcm(e.target.value.replace(/\D/g, '').slice(0, 8))} inputMode="numeric" maxLength={8} />
            <Input id="produto-cest" label="CEST" hint="Só para produtos com substituição tributária." value={cest} onChange={(e) => setCest(e.target.value.replace(/\D/g, ''))} inputMode="numeric" />
            <Input id="produto-cfop" label="CFOP padrão de venda" hint="Exemplo: 5102, venda dentro do estado." value={cfop} onChange={(e) => setCfop(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" maxLength={4} />
            <Input id="produto-csosn" label="CSOSN" hint="Exemplo: 102, sem permissão de crédito." value={csosn} onChange={(e) => setCsosn(e.target.value.replace(/\D/g, '').slice(0, 3))} inputMode="numeric" maxLength={3} />
          </div>
        </Secao>

        <div className="flex justify-end gap-2 pb-4">
          <Button type="button" variant="secondary" onClick={() => router.push(voltarPara)} disabled={salvando}>Cancelar</Button>
          <Button type="submit" loading={salvando}>Salvar</Button>
        </div>
      </form>
    </div>
  )
}
