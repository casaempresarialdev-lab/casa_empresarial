-- Marketing — CRM, item 1 do PDF do Rodrigo (dez/2026): o CRM passa a copiar o protótipo.
-- O formulário do lead ganha 3 campos que estavam no protótipo e não existiam aqui:
--   data_nascimento → "Data de nascimento ou de abertura" (avisos e campanhas)
--   origem_outro    → "Qual outro meio?" (preenchido quando a origem é "Outro")
--   interesse       → o que o lead procura ou pediu
-- responsavel_id, valor_estimado e motivo_nao_confirmado ficam na tabela (nada é apagado),
-- mas a tela deixa de usá-los: o protótipo não tem esses campos.
-- Pode ser executada de novo sem efeito colateral.

ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS data_nascimento DATE;
ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS origem_outro TEXT;
ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS interesse TEXT;

NOTIFY pgrst, 'reload schema';
