-- Operacional — Proposta, item A do raio-x do Rodrigo: biblioteca de modelos reutilizáveis de
-- proposta, montados com blocos (logo, título, dados da empresa/cliente, tabela de itens, total,
-- texto livre, imagem, linha divisória, assinaturas). Sem ligação com nenhuma OS específica —
-- isso é o item B, que usa esses modelos dentro do Kanban da Ordem de Serviço.

CREATE TABLE proposal_templates (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  nome        TEXT NOT NULL,
  blocos      JSONB NOT NULL DEFAULT '[]',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE proposal_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "proposal_templates_policy" ON proposal_templates USING (is_company_member(company_id));
CREATE INDEX idx_proposal_templates_company ON proposal_templates (company_id);

CREATE TRIGGER proposal_templates_updated_at
  BEFORE UPDATE ON proposal_templates
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

NOTIFY pgrst, 'reload schema';
