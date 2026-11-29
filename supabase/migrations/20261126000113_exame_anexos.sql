-- Encaminhamento para exame (admissional e demissional): escolher se a guia padrão da clínica vai junto
-- e anexar outros documentos, no lugar da guia ou junto com ela.

ALTER TABLE admission_exams
  ADD COLUMN IF NOT EXISTS enviar_guia BOOLEAN NOT NULL DEFAULT true,
  -- [{ "path": "...", "nome": "arquivo.pdf" }] no bucket "documentos"
  ADD COLUMN IF NOT EXISTS anexos JSONB NOT NULL DEFAULT '[]';

ALTER TABLE termination_exams
  ADD COLUMN IF NOT EXISTS enviar_guia BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS anexos JSONB NOT NULL DEFAULT '[]';
