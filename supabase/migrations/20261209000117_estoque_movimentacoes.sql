-- Operacional 2.0 — Etapa 3 (Estoque): histórico de movimentação. Hoje products.estoque_atual
-- é só um contador, sem nenhum registro de quem/quando/por quê mudou — essa tabela passa a
-- registrar daqui pra frente (automático, nos recebimentos de compra e entregas de venda que já
-- davam entrada/baixa no estoque; e manual, pelos acertos feitos na tela de Estoque).

CREATE TABLE stock_movements (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  product_id  UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  tipo        TEXT NOT NULL CHECK (tipo IN ('entrada', 'saida', 'ajuste')),
  quantidade  INT NOT NULL CHECK (quantidade > 0),
  motivo      TEXT,
  -- de onde veio o movimento: pedido de compra recebido, pedido de venda entregue, ou acerto manual na tela de Estoque
  origem      TEXT NOT NULL DEFAULT 'ajuste' CHECK (origem IN ('pedido_compra', 'pedido_venda', 'ajuste')),
  origem_id   UUID,
  criado_por  UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "stock_movements_policy" ON stock_movements USING (is_company_member(company_id));

CREATE INDEX idx_stock_movements_company ON stock_movements (company_id, created_at DESC);
CREATE INDEX idx_stock_movements_product ON stock_movements (product_id, created_at DESC);

NOTIFY pgrst, 'reload schema';
