-- Marketing — CRM (item 6 do raio-x do Rodrigo): funil de prospecção
-- Novo → Em contato → Reunião marcada → Proposta enviada → Proposta aprovada,
-- mais 2 estados fora do funil (Não confirmado / Convertido). Ao chegar em
-- "Proposta aprovada" o lead vira um Contato automaticamente (contact_id).
--
-- Gatilho de "Em contato" → "Reunião marcada" (resposta do Rodrigo, 17/12): não é uma
-- agenda própria do CRM — é a Agenda principal do sistema (dashboard/visão geral,
-- tabela "reminders"). Por isso reminders ganha uma coluna opcional ligando o evento
-- a um lead: agendar reunião linkada avança a etapa; cancelar a única reunião futura
-- do lead reverte pra "Em contato" (lógica nas Server Actions, não aqui).

CREATE TABLE crm_leads (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  -- Dados
  nome        TEXT NOT NULL,
  telefone    TEXT,
  email       TEXT,
  empresa     TEXT,
  -- Origem / campanha
  origem      TEXT,
  campanha    TEXT,
  -- Acompanhamento
  responsavel_id  UUID REFERENCES profiles(id) ON DELETE SET NULL,
  valor_estimado  NUMERIC(12,2),
  observacoes     TEXT,
  etapa       TEXT NOT NULL DEFAULT 'novo'
              CHECK (etapa IN ('novo', 'em_contato', 'reuniao_marcada', 'proposta_enviada', 'proposta_aprovada', 'nao_confirmado', 'convertido')),
  motivo_nao_confirmado TEXT,
  -- Contato gerado automaticamente ao chegar em "Proposta aprovada"
  contact_id  UUID REFERENCES contacts(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE crm_leads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "crm_leads_policy" ON crm_leads USING (is_company_member(company_id));
CREATE INDEX idx_crm_leads_company ON crm_leads (company_id);

CREATE TRIGGER crm_leads_updated_at
  BEFORE UPDATE ON crm_leads
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Evento da Agenda principal vinculado a um lead (reunião marcada pelo CRM)
ALTER TABLE reminders ADD COLUMN IF NOT EXISTS crm_lead_id UUID REFERENCES crm_leads(id) ON DELETE SET NULL;

NOTIFY pgrst, 'reload schema';
