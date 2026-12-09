-- Operacional 2.0 — Etapa 6: Precificação. Calculadora de custo (insumos do estoque + custos
-- externos) → preço sugerido. Segue a seção 15 do documento da Carol.

-- ------------------------------------------------------------
-- CUSTOS EXTERNOS — gastos que não são produto nem estoque (gás, aluguel, gasolina)
-- ------------------------------------------------------------
CREATE TABLE external_costs (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id     UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  nome           TEXT NOT NULL,
  descricao      TEXT,
  unidade        TEXT NOT NULL CHECK (unidade IN ('litro', 'quilo', 'hora', 'mes', 'km', 'botijao', 'unidade')),
  valor_unitario NUMERIC(12,2) NOT NULL,
  ativo          BOOLEAN NOT NULL DEFAULT true,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE external_costs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "external_costs_policy" ON external_costs USING (is_company_member(company_id));
CREATE TRIGGER external_costs_updated_at BEFORE UPDATE ON external_costs
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE INDEX idx_external_costs_company ON external_costs (company_id, ativo);

-- ------------------------------------------------------------
-- RECEITA DE CUSTO — cada linha é um ingrediente (produto do estoque OU custo externo) de um
-- produto/serviço do catálogo. "Uma receita não usa o próprio item como ingrediente" é validado
-- na aplicação, não aqui.
-- ------------------------------------------------------------
CREATE TABLE pricing_recipe_items (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id             UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  product_id             UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  ingrediente_tipo       TEXT NOT NULL CHECK (ingrediente_tipo IN ('produto', 'custo_externo')),
  ingrediente_produto_id UUID REFERENCES products(id) ON DELETE CASCADE,
  ingrediente_custo_id   UUID REFERENCES external_costs(id) ON DELETE CASCADE,
  quantidade             NUMERIC(12,4) NOT NULL CHECK (quantidade > 0),
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    (ingrediente_tipo = 'produto' AND ingrediente_produto_id IS NOT NULL AND ingrediente_custo_id IS NULL) OR
    (ingrediente_tipo = 'custo_externo' AND ingrediente_custo_id IS NOT NULL AND ingrediente_produto_id IS NULL)
  )
);

ALTER TABLE pricing_recipe_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pricing_recipe_items_policy" ON pricing_recipe_items USING (is_company_member(company_id));
CREATE INDEX idx_pricing_recipe_product ON pricing_recipe_items (product_id);
CREATE INDEX idx_pricing_recipe_custo ON pricing_recipe_items (ingrediente_custo_id);

-- ------------------------------------------------------------
-- PRODUTOS — rendimento da receita (só produto, não serviço) e os 4 percentuais da
-- precificação, lembrados de uma vez pra outra
-- ------------------------------------------------------------
ALTER TABLE products ADD COLUMN IF NOT EXISTS precificacao_rendimento NUMERIC(12,4);
ALTER TABLE products ADD COLUMN IF NOT EXISTS precificacao_despesas_pct NUMERIC(5,2);
ALTER TABLE products ADD COLUMN IF NOT EXISTS precificacao_impostos_pct NUMERIC(5,2);
ALTER TABLE products ADD COLUMN IF NOT EXISTS precificacao_comissao_pct NUMERIC(5,2);
ALTER TABLE products ADD COLUMN IF NOT EXISTS precificacao_margem_pct NUMERIC(5,2);

NOTIFY pgrst, 'reload schema';
