-- Dados completos da CTPS (antes só a série) e anexos separados de CNH e Identidade (CIN).
-- Os anexos antigos "RG frente / CNH" e "RG verso" continuam na ficha de quem já os enviou.

ALTER TABLE employees
  ADD COLUMN IF NOT EXISTS numero_ctps   TEXT,
  ADD COLUMN IF NOT EXISTS uf_ctps       TEXT,
  ADD COLUMN IF NOT EXISTS ctps_emissao  DATE,
  ADD COLUMN IF NOT EXISTS doc_cnh_path  TEXT,
  ADD COLUMN IF NOT EXISTS doc_cin_path  TEXT;
