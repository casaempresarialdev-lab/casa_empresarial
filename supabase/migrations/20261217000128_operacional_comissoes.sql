-- Operacional — Comissões (seção 1 do raio-x do Rodrigo): regra padrão da empresa (% sobre uma
-- base) e regra por vendedor (% sobre uma base, ou valor fixo por dia trabalhado na escala).
-- Motor de cálculo real, ligado a Pedidos de Venda/OS de verdade — ao contrário do protótipo,
-- que usava dados mockados.

CREATE TABLE commission_rules (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  -- NULL = regra padrão da empresa, vale pra quem não tem regra própria
  employee_id UUID REFERENCES employees(id) ON DELETE CASCADE,
  tipo        TEXT NOT NULL DEFAULT 'percentual' CHECK (tipo IN ('percentual', 'valor_fixo_dia')),
  base        TEXT CHECK (base IN ('faturamento', 'receita_bruta', 'lucro_liquido', 'produtos_vendidos', 'taxa_servico')),
  percentual  NUMERIC(5,2),
  valor_fixo  NUMERIC(10,2),
  ativo       BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    (tipo = 'percentual'    AND base IS NOT NULL AND percentual IS NOT NULL AND valor_fixo IS NULL) OR
    (tipo = 'valor_fixo_dia' AND base IS NULL     AND valor_fixo IS NOT NULL AND percentual IS NULL)
  ),
  -- Regra padrão (sem funcionário) só aceita % sobre as 3 bases gerais da empresa
  CHECK (employee_id IS NOT NULL OR (tipo = 'percentual' AND base IN ('faturamento', 'receita_bruta', 'lucro_liquido')))
);

CREATE UNIQUE INDEX uq_commission_rules_padrao      ON commission_rules (company_id) WHERE employee_id IS NULL;
CREATE UNIQUE INDEX uq_commission_rules_funcionario ON commission_rules (company_id, employee_id) WHERE employee_id IS NOT NULL;

ALTER TABLE commission_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "commission_rules_policy" ON commission_rules USING (is_company_member(company_id));

CREATE TRIGGER commission_rules_updated_at
  BEFORE UPDATE ON commission_rules
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

NOTIFY pgrst, 'reload schema';
