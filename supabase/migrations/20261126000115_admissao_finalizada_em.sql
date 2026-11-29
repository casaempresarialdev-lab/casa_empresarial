-- Quando a admissão foi concluída pelo kanban. As finalizadas continuam na coluna "Finalizado"
-- para consulta (quem foi cadastrado direto na Equipe não passou pelo processo e fica de fora).

ALTER TABLE employees ADD COLUMN IF NOT EXISTS admissao_finalizada_em TIMESTAMPTZ;

-- Admissões já concluídas: a data vem do registro "Admissão finalizada em ..." no histórico
UPDATE employees e
SET admissao_finalizada_em = n.quando
FROM (
  SELECT employee_id, MAX(created_at) AS quando
  FROM admission_notes
  WHERE texto LIKE 'Admissão finalizada em%' AND employee_id IS NOT NULL
  GROUP BY employee_id
) n
WHERE e.id = n.employee_id
  AND e.admission_stage = 'finalizado'
  AND e.admissao_finalizada_em IS NULL;

CREATE INDEX IF NOT EXISTS idx_employees_admissao_finalizada ON employees (company_id, admissao_finalizada_em DESC)
  WHERE admissao_finalizada_em IS NOT NULL;
