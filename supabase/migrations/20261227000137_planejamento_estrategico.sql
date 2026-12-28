-- Marketing — Planejamento Estratégico, item 4 do PDF do Rodrigo (dez/2026), copiando o protótipo.
-- Planos no ciclo PDCA. O status não é gravado: é calculado (Iniciado → Em andamento na data de
-- início → Atrasado quando o prazo passa). Só o encerramento é gravado (Concluído ou Cancelado),
-- pelo campo "Encerrar plano". O progresso também é calculado (valor inicial, atual e alvo).
-- Os textos das escolhas são gravados como aparecem na tela, igual ao protótipo.
-- Pode ser executada de novo sem efeito colateral.

CREATE TABLE IF NOT EXISTS planos_estrategicos (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  area            TEXT CHECK (area IN ('Administrativo', 'Operacional', 'Financeiro', 'Pessoas', 'Marketing')),
  tema            TEXT NOT NULL,
  motivo          TEXT,
  meta            TEXT,
  indicador       TEXT,
  valor_inicial   NUMERIC,
  valor_atual     NUMERIC,
  valor_alvo      NUMERIC,
  plano_acao      TEXT,
  -- Nome de quem responde (equipe ativa ou o usuário que cadastrou), como o "Feito por" do pós-venda
  responsavel     TEXT,
  inicio          DATE,
  prazo           DATE,
  frequencia      TEXT CHECK (frequencia IN ('Semanal', 'Quinzenal', 'Mensal', 'Trimestral')),
  prioridade      TEXT CHECK (prioridade IN ('Alta', 'Média', 'Baixa')),
  -- "Encerrar plano": vazio = em aberto (status automático)
  encerramento    TEXT CHECK (encerramento IN ('Concluído', 'Cancelado')),
  objetivo        TEXT CHECK (objetivo IN ('Força', 'Fraqueza', 'Oportunidade', 'Ameaça')),
  ir_para_alerta  BOOLEAN NOT NULL DEFAULT false,
  observacoes     TEXT,
  created_by      UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS planos_estrategicos_updated_at ON planos_estrategicos;
CREATE TRIGGER planos_estrategicos_updated_at BEFORE UPDATE ON planos_estrategicos
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE planos_estrategicos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "planos_estrategicos_policy" ON planos_estrategicos;
CREATE POLICY "planos_estrategicos_policy" ON planos_estrategicos USING (is_company_member(company_id));
CREATE INDEX IF NOT EXISTS idx_planos_estrategicos_company ON planos_estrategicos (company_id, created_at);

NOTIFY pgrst, 'reload schema';
