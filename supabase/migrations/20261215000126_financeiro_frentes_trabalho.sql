-- Financeiro — Frentes de Trabalho (evolução do Centro de Custo, seção 6.4 do protótipo do
-- Rodrigo): rateio percentual de cada lançamento entre N frentes, somando até 100%. Deixa de
-- ser 1 FK única (transactions.cost_center_id) e vira uma tabela filha 1:N com peso. A soma de
-- 100% é validada na Server Action — não dá pra expressar soma de várias linhas num CHECK simples.

CREATE TABLE transaction_rateios (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id     UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  cost_center_id UUID NOT NULL REFERENCES cost_centers(id) ON DELETE CASCADE,
  percentual     NUMERIC(5,2) NOT NULL CHECK (percentual > 0 AND percentual <= 100),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (transaction_id, cost_center_id)
);

ALTER TABLE transaction_rateios ENABLE ROW LEVEL SECURITY;
CREATE POLICY "transaction_rateios_policy" ON transaction_rateios USING (is_company_member(company_id));
CREATE INDEX idx_transaction_rateios_transaction  ON transaction_rateios (transaction_id);
CREATE INDEX idx_transaction_rateios_cost_center  ON transaction_rateios (cost_center_id);

-- Backfill: lançamentos que já tinham um centro de custo único viram rateio de 100% nele.
INSERT INTO transaction_rateios (company_id, transaction_id, cost_center_id, percentual)
SELECT company_id, id, cost_center_id, 100
FROM transactions
WHERE cost_center_id IS NOT NULL;

ALTER TABLE transactions DROP COLUMN cost_center_id;

NOTIFY pgrst, 'reload schema';
