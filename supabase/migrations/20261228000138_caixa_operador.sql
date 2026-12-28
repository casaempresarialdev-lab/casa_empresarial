-- Item 8 (Caixa): quem está operando o caixa, informado ao abrir (protótipo: "Operador").
-- Texto livre, já preenchido com o nome de quem abre. Caixas antigos ficam sem e mostram quem abriu.
ALTER TABLE cash_sessions ADD COLUMN IF NOT EXISTS operador TEXT;
