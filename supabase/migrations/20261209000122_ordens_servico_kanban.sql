-- Operacional 2.0 — Etapa 8: Ordens de Serviço. Converte o status fixo (aberta/concluída/
-- cancelada) em quadro Kanban com colunas personalizáveis por empresa, e adiciona os campos
-- do cadastro descritos na seção 16 do documento da Carol. Mantém o padrão visual do Rogel
-- (modal, não página de detalhe) — decisão já registrada na Etapa 1.

-- ------------------------------------------------------------
-- COLUNAS DO QUADRO — personalizáveis por empresa. Uma delas marca "é a etapa de conclusão":
-- ao uma ordem chegar nela, grava a data de conclusão real e lança o recebimento.
-- ------------------------------------------------------------
CREATE TABLE service_order_stages (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id   UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  nome         TEXT NOT NULL,
  ordem        INT NOT NULL,
  is_conclusao BOOLEAN NOT NULL DEFAULT false,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE service_order_stages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_order_stages_policy" ON service_order_stages USING (is_company_member(company_id));
CREATE INDEX idx_service_order_stages_company ON service_order_stages (company_id, ordem);

-- Semeia 3 colunas padrão pra cada empresa já existente
INSERT INTO service_order_stages (company_id, nome, ordem, is_conclusao)
SELECT id, 'Aberta', 1, false FROM companies
UNION ALL
SELECT id, 'Em andamento', 2, false FROM companies
UNION ALL
SELECT id, 'Concluída', 3, true FROM companies;

-- ------------------------------------------------------------
-- NOVOS CAMPOS DO CADASTRO (seção 16): local, materiais, funcionário, prioridade,
-- autorização, custo estimado, datas de conclusão e agendamento.
-- ------------------------------------------------------------
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS stage_id UUID REFERENCES service_order_stages(id);
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS cancelada BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS local TEXT;
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS funcionario_id UUID REFERENCES employees(id) ON DELETE SET NULL;
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS prioridade TEXT NOT NULL DEFAULT 'media' CHECK (prioridade IN ('baixa', 'media', 'alta', 'urgente'));
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS autorizacao TEXT NOT NULL DEFAULT 'nao_necessaria' CHECK (autorizacao IN ('nao_necessaria', 'aguardando', 'autorizada', 'recusada'));
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS custo_estimado NUMERIC(12,2);
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS conclusao_esperada DATE;
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS conclusao_real DATE;
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS agendamento_em TIMESTAMPTZ;

-- Backfill: mapeia o status antigo pra coluna + flag de cancelada, antes de tirar o status de uso
UPDATE service_orders so SET stage_id = (
  SELECT id FROM service_order_stages s WHERE s.company_id = so.company_id AND s.nome = 'Aberta'
) WHERE so.status = 'aberta';

UPDATE service_orders so SET
  stage_id = (SELECT id FROM service_order_stages s WHERE s.company_id = so.company_id AND s.nome = 'Concluída'),
  conclusao_real = so.data
WHERE so.status = 'concluida';

UPDATE service_orders so SET
  stage_id = (SELECT id FROM service_order_stages s WHERE s.company_id = so.company_id AND s.nome = 'Aberta'),
  cancelada = true
WHERE so.status = 'cancelada';

ALTER TABLE service_orders ALTER COLUMN stage_id SET NOT NULL;

-- ------------------------------------------------------------
-- MATERIAIS — ferramentas/materiais escolhidos do cadastro de Produtos, com quantidade.
-- Um mesmo item não entra duas vezes (UNIQUE). Custo e baixa de estoque ficam de fora —
-- a própria Carol não decidiu isso ainda (seção 17).
-- ------------------------------------------------------------
CREATE TABLE service_order_materiais (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id       UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  service_order_id UUID NOT NULL REFERENCES service_orders(id) ON DELETE CASCADE,
  product_id       UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  quantidade       NUMERIC(12,4) NOT NULL CHECK (quantidade > 0),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (service_order_id, product_id)
);

ALTER TABLE service_order_materiais ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_order_materiais_policy" ON service_order_materiais USING (is_company_member(company_id));
CREATE INDEX idx_service_order_materiais_order ON service_order_materiais (service_order_id);

NOTIFY pgrst, 'reload schema';
