-- Stage 5 (Proposta item B): a OS pode usar um modelo de proposta (proposal_templates) e ganha
-- um link público somente-leitura pra enviar/compartilhar (mesmo padrão de companies.solicitacao_token).
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS proposal_template_id UUID REFERENCES proposal_templates(id) ON DELETE SET NULL;
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS proposta_token UUID UNIQUE DEFAULT gen_random_uuid();

NOTIFY pgrst, 'reload schema';
