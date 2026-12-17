-- Financeiro — fila de solicitação de pagamento/recebimento (seção 2 do raio-x da Carol):
-- link público único por empresa (sem login) onde qualquer pessoa pede um pagamento ou
-- recebimento; o financeiro revisa, edita e aprova (ou rejeita) antes de virar lançamento.

ALTER TABLE companies ADD COLUMN IF NOT EXISTS solicitacao_token UUID UNIQUE DEFAULT gen_random_uuid();

CREATE TABLE payment_requests (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id          UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  tipo                TEXT NOT NULL CHECK (tipo IN ('pagamento', 'recebimento')),
  descricao           TEXT NOT NULL,
  valor               NUMERIC(12,2) NOT NULL CHECK (valor > 0),
  data_desejada       DATE,
  solicitante_nome    TEXT NOT NULL,
  solicitante_contato TEXT,
  observacao          TEXT,
  status              TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'aprovado', 'rejeitado')),
  transaction_id      UUID REFERENCES transactions(id) ON DELETE SET NULL,
  aceite_ip           TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at         TIMESTAMPTZ,
  reviewed_by         UUID REFERENCES profiles(id) ON DELETE SET NULL
);

ALTER TABLE payment_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "payment_requests_policy" ON payment_requests USING (is_company_member(company_id));
CREATE INDEX idx_payment_requests_company ON payment_requests (company_id, status);

NOTIFY pgrst, 'reload schema';
