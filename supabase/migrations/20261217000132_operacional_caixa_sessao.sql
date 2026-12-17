-- Operacional — Caixa (item 9 do raio-x do Rodrigo): sessão de caixa mais rica, separada da
-- venda em si (que já existe e fica igual). Sangria/suprimento durante a sessão aberta; ao
-- fechar, a conferência de gaveta (dinheiro contado) já existia na UI — agora a diferença vira
-- lançamento automático no financeiro (quebra = pagamento, sobra = recebimento) e fica
-- registrada na própria sessão, pro histórico.

CREATE TABLE cash_movements (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cash_session_id UUID NOT NULL REFERENCES cash_sessions(id) ON DELETE CASCADE,
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  tipo            TEXT NOT NULL CHECK (tipo IN ('sangria', 'suprimento')),
  valor           NUMERIC(10,2) NOT NULL CHECK (valor > 0),
  motivo          TEXT NOT NULL,
  created_by      UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE cash_movements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cash_movements_policy" ON cash_movements USING (is_company_member(company_id));
CREATE INDEX idx_cash_movements_session ON cash_movements (cash_session_id);

-- Diferença apurada na conferência de gaveta (contado - esperado) e o lançamento gerado por ela
ALTER TABLE cash_sessions ADD COLUMN IF NOT EXISTS diferenca NUMERIC(10,2);
ALTER TABLE cash_sessions ADD COLUMN IF NOT EXISTS transaction_id UUID REFERENCES transactions(id) ON DELETE SET NULL;

NOTIFY pgrst, 'reload schema';
