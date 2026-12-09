-- Operacional 2.0 — Etapa 7: Assinaturas. Módulo novo para cobranças mensais recorrentes
-- com identificadores flexíveis (vaga, armário, matrícula, contrato etc.), seção 6.7 do
-- documento da Carol.

-- ------------------------------------------------------------
-- ITEM DE ASSINATURA — o que pode ser assinado: novo ou vinculado a um produto/serviço
-- já cadastrado (herda nome e valor, mas pode ter override na própria assinatura).
-- ------------------------------------------------------------
CREATE TABLE subscription_items (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id          UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  origem              TEXT NOT NULL CHECK (origem IN ('novo', 'vinculado')),
  produto_id          UUID REFERENCES products(id) ON DELETE SET NULL,
  nome                TEXT NOT NULL,
  descricao           TEXT,
  categoria           TEXT,
  valor_mensal        NUMERIC(12,2) NOT NULL,
  dia_vencimento      INT NOT NULL CHECK (dia_vencimento BETWEEN 1 AND 28),
  unidade_label       TEXT NOT NULL DEFAULT 'unidade',
  quantidade_unidades INT CHECK (quantidade_unidades IS NULL OR quantidade_unidades > 0),
  ativo               BOOLEAN NOT NULL DEFAULT true,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    (origem = 'vinculado' AND produto_id IS NOT NULL) OR
    (origem = 'novo' AND produto_id IS NULL)
  )
);

ALTER TABLE subscription_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "subscription_items_policy" ON subscription_items USING (is_company_member(company_id));
CREATE TRIGGER subscription_items_updated_at BEFORE UPDATE ON subscription_items
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE INDEX idx_subscription_items_company ON subscription_items (company_id, ativo);

-- ------------------------------------------------------------
-- ASSINATURA — cliente + item assinado. Situação só pausa/reativa, conforme a Carol
-- (sem "cancelar" formal, diferente dos outros cadastros).
-- ------------------------------------------------------------
CREATE TABLE subscriptions (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id             UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  contact_id             UUID NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  subscription_item_id   UUID NOT NULL REFERENCES subscription_items(id) ON DELETE CASCADE,
  identificador          TEXT,
  valor_mensal           NUMERIC(12,2) NOT NULL,
  dia_vencimento         INT NOT NULL CHECK (dia_vencimento BETWEEN 1 AND 28),
  situacao               TEXT NOT NULL DEFAULT 'ativa' CHECK (situacao IN ('ativa', 'pausada', 'inadimplente')),
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "subscriptions_policy" ON subscriptions USING (is_company_member(company_id));
CREATE TRIGGER subscriptions_updated_at BEFORE UPDATE ON subscriptions
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE INDEX idx_subscriptions_company ON subscriptions (company_id, situacao);
CREATE INDEX idx_subscriptions_item ON subscriptions (subscription_item_id);

NOTIFY pgrst, 'reload schema';
