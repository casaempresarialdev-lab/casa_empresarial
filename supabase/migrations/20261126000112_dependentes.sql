-- Dependentes do funcionário, informados na admissão (link do candidato ou painel), com os documentos de cada um.
-- Os documentos exigidos variam pelo parentesco e pela idade (regras em lib/dependentes.ts).

CREATE TABLE IF NOT EXISTS employee_dependents (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  nome        TEXT NOT NULL,
  cpf         TEXT,
  nascimento  DATE,
  -- filho | enteado | conjuge | companheiro | outro (irmão, neto, menor sob guarda…)
  parentesco  TEXT NOT NULL CHECK (parentesco IN ('filho', 'enteado', 'conjuge', 'companheiro', 'outro')),
  -- Inválido ou incapaz (exige atestado/laudo)
  invalido    BOOLEAN NOT NULL DEFAULT false,
  -- { "<tipo>": { "path": "...", "nome": "arquivo.pdf" } } no bucket "documentos"
  documentos  JSONB NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_employee_dependents_employee ON employee_dependents (employee_id);
CREATE INDEX IF NOT EXISTS idx_employee_dependents_company ON employee_dependents (company_id);
ALTER TABLE employee_dependents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "employee_dependents_policy" ON employee_dependents;
CREATE POLICY "employee_dependents_policy" ON employee_dependents USING (is_company_member(company_id));
