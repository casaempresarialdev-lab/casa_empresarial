-- Operacional 2.0 — Etapa 4: aprovação financeira do Pedido de Compra antes do recebimento.
-- Decisões do Rodrigo (09/12): aprovação e recebimento são dois passos separados; quem aprova
-- é qualquer pessoa com acesso a Financeiro (sem conceito novo de "responsável financeiro");
-- "solicitado por" é sempre o usuário logado que criou o pedido, não um campo escolhido à mão.

ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS solicitado_por_id UUID REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS decidido_por_id UUID REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS decidido_em TIMESTAMPTZ;
ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS motivo_recusa TEXT;

-- A constraint antiga precisa sair ANTES do UPDATE, senão ela barra o status novo
ALTER TABLE purchase_orders DROP CONSTRAINT IF EXISTS purchase_orders_status_check;

-- Rascunho/enviado/confirmado deixam de existir como status — todo pedido que ainda não foi
-- recebido nem cancelado passa a ser "aguardando aprovação"
UPDATE purchase_orders SET status = 'aguardando_aprovacao' WHERE status IN ('rascunho', 'enviado', 'confirmado');

ALTER TABLE purchase_orders ADD CONSTRAINT purchase_orders_status_check
  CHECK (status IN ('aguardando_aprovacao', 'aprovado', 'recusado', 'recebido', 'cancelado'));
ALTER TABLE purchase_orders ALTER COLUMN status SET DEFAULT 'aguardando_aprovacao';

NOTIFY pgrst, 'reload schema';
