'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { PdvSaleItem } from '../actions'

// Nota da venda do PDV (protótipo: "Recibo sem valor fiscal", 80 mm) com a logomarca da empresa no topo
// (Item 10 do Rodrigo). Aparece na tela e, numa cópia fora da página (#recibo-impressao), é a única
// coisa impressa: a regra @media print do globals.css esconde todo o resto, então sai uma folha só,
// sem botões nem a tela de venda por trás.

export type EmpresaRecibo = { nome: string; cnpj: string | null; logoUrl: string | null }

interface Props {
  itens: PdvSaleItem[]
  subtotal: number
  desconto: number
  total: number
  formaPagamento: string
  troco: number
  /** Valor entregue em dinheiro pelo cliente */
  recebido: number | null
  clienteNome: string
  empresa: EmpresaRecibo
  operador: string | null
  quando: Date
}

const FORMA_LABELS: Record<string, string> = {
  dinheiro: 'Dinheiro',
  pix: 'PIX',
  credito: 'Cartão de crédito',
  debito: 'Cartão de débito',
  outro: 'Outro',
}

const brl = (val: number) => val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function cnpjFormatado(doc: string) {
  const d = doc.replace(/\D/g, '')
  return d.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : doc
}

function Linha({ rotulo, valor, forte }: { rotulo: string; valor: string; forte?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 ${forte ? 'font-bold text-sm' : 'text-xs'}`}>
      <span>{rotulo}</span><span className="whitespace-nowrap">{valor}</span>
    </div>
  )
}

function Recibo({ itens, subtotal, desconto, total, formaPagamento, troco, recebido, clienteNome, empresa, operador, quando }: Props) {
  return (
    <div className="recibo text-black">
      <div className="text-center pb-2 mb-2 border-b border-dashed border-gray-300 flex flex-col items-center gap-1">
        {empresa.logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={empresa.logoUrl} alt={empresa.nome || 'Logomarca da empresa'} className="max-h-16 max-w-[60mm] object-contain" />
        )}
        {empresa.nome && <p className="font-bold text-sm">{empresa.nome}</p>}
        {empresa.cnpj && <p className="text-[11px]">CNPJ {cnpjFormatado(empresa.cnpj)}</p>}
        <p className="text-[11px] text-gray-600">Recibo sem valor fiscal</p>
      </div>

      <div className="text-xs pb-2 mb-2 border-b border-dashed border-gray-300">
        <p>{quando.toLocaleDateString('pt-BR')} {quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</p>
        {operador && <p>Operador: {operador}</p>}
        <p>Cliente: {clienteNome || 'Consumidor'}</p>
      </div>

      <div className="space-y-1.5 pb-2 mb-2 border-b border-dashed border-gray-300">
        {itens.map((item, idx) => (
          <div key={idx} className="flex justify-between gap-3 text-xs">
            <span>
              {item.nome}
              <br />
              <span className="text-gray-600">{item.qtd} × {brl(item.preco_unitario)}</span>
            </span>
            <span className="whitespace-nowrap">{brl(item.subtotal)}</span>
          </div>
        ))}
      </div>

      <div className="space-y-1">
        <Linha rotulo="Subtotal" valor={brl(subtotal)} />
        {desconto > 0 && <Linha rotulo="Desconto" valor={`− ${brl(desconto)}`} />}
        <Linha rotulo="Total" valor={brl(total)} forte />
        <Linha rotulo={FORMA_LABELS[formaPagamento] ?? formaPagamento} valor={brl(total)} />
        {recebido !== null && <Linha rotulo="Recebido em dinheiro" valor={brl(recebido)} />}
        {troco > 0 && <Linha rotulo="Troco" valor={brl(troco)} />}
      </div>

      <p className="text-center text-[11px] text-gray-600 mt-3">Obrigado pela preferência!</p>
    </div>
  )
}

export function Comprovante(props: Props) {
  const [montado, setMontado] = useState(false)
  useEffect(() => setMontado(true), [])

  return (
    <>
      <div className="mx-auto w-full max-w-[80mm] border border-dashed rounded-lg p-4 bg-white" style={{ borderColor: 'var(--color-bg-surface)' }}>
        <Recibo {...props} />
      </div>
      {/* Cópia só para impressão, direto no <body> (fora da tela de venda e do popup) */}
      {montado && createPortal(
        <div id="recibo-impressao" aria-hidden="true">
          <Recibo {...props} />
        </div>,
        document.body,
      )}
    </>
  )
}
