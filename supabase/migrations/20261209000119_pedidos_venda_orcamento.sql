-- Operacional 2.0 — Etapa 5: Pedidos de Venda. Só o que o documento da Carol decide de fato:
-- renomeia "rascunho" pra "orçamento" e acrescenta "recusado". O pipeline de produção que já
-- existe (confirmado → em produção → enviado → entregue) continua igual — ela não manda
-- tirar isso, só não detalha onde. Campos novos: frete, parcelas, vendedor.

-- A constraint antiga precisa sair ANTES do UPDATE, senão ela barra o status novo
ALTER TABLE sale_orders DROP CONSTRAINT IF EXISTS sale_orders_status_check;

UPDATE sale_orders SET status = 'orcamento' WHERE status = 'rascunho';

ALTER TABLE sale_orders ADD CONSTRAINT sale_orders_status_check
  CHECK (status IN ('orcamento', 'confirmado', 'em_producao', 'enviado', 'entregue', 'recusado', 'cancelado'));
ALTER TABLE sale_orders ALTER COLUMN status SET DEFAULT 'orcamento';

ALTER TABLE sale_orders ADD COLUMN IF NOT EXISTS frete NUMERIC(12,2);
ALTER TABLE sale_orders ADD COLUMN IF NOT EXISTS parcelas INT;
ALTER TABLE sale_orders ADD COLUMN IF NOT EXISTS vendedor_id UUID REFERENCES employees(id) ON DELETE SET NULL;

NOTIFY pgrst, 'reload schema';
