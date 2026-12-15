-- Ordens de Serviço passa a usar etapas fixas, igual ao motor de admissão/rescisão
-- (lib/etapas-processo.ts + app/(app)/operacional/ordens-de-servico/etapas.ts), em vez do
-- quadro de colunas livre da Etapa 8. "etapa" é estável (não muda ao a empresa inativar/
-- renomear uma etapa padrão) pois é o valor gravado no registro. A tabela service_order_stages
-- deixa de ser usada; fica no banco até a versão antiga sair do ar (mesmo caminho da
-- company_admission_stages, ver 20261104000076_admissao_etapas_fixas.sql).

ALTER TABLE service_orders ADD COLUMN etapa TEXT;

UPDATE service_orders so SET etapa = CASE
  WHEN EXISTS (SELECT 1 FROM service_order_stages s WHERE s.id = so.stage_id AND s.is_conclusao) THEN 'concluida'
  ELSE 'proposta'
END;

ALTER TABLE service_orders ALTER COLUMN etapa SET NOT NULL;
ALTER TABLE service_orders ALTER COLUMN etapa SET DEFAULT 'proposta';
ALTER TABLE service_orders DROP COLUMN stage_id;

-- Data em que a proposta foi emitida (etapa "Proposta") e em que a execução foi marcada como
-- concluída manualmente (etapa "Execução" — sem outro sinal objetivo disponível ainda)
ALTER TABLE service_orders ADD COLUMN proposta_emitida_em TIMESTAMPTZ;
ALTER TABLE service_orders ADD COLUMN execucao_concluida_em TIMESTAMPTZ;

-- Etapas do processo escolhidas pela empresa, na ordem (ver etapas.ts). Mesmo formato de
-- admission_settings.etapas / termination_settings.etapas.
CREATE TABLE service_order_settings (
  company_id  UUID PRIMARY KEY REFERENCES companies(id) ON DELETE CASCADE,
  etapas      JSONB,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE service_order_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_order_settings_policy" ON service_order_settings USING (is_company_member(company_id));

NOTIFY pgrst, 'reload schema';
