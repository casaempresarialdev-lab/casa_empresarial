-- Datas de pagamento livres na configuração da folha:
--   salário no último dia útil do mês, no Nº dia útil do mês seguinte ou num dia fixo do próprio mês ou do seguinte;
--   benefícios junto com o salário ou num dia do mês anterior (antes do mês começar), do próprio mês ou do seguinte;
--   dias de 1 a 31 (em mês mais curto, vale o último dia).

ALTER TABLE payroll_settings DROP CONSTRAINT IF EXISTS payroll_settings_pagamento_tipo_check;
ALTER TABLE payroll_settings ADD CONSTRAINT payroll_settings_pagamento_tipo_check
  CHECK (pagamento_tipo IN ('dia_util', 'dia_fixo', 'ultimo_dia_util'));

ALTER TABLE payroll_settings DROP CONSTRAINT IF EXISTS payroll_settings_pagamento_dia_check;
ALTER TABLE payroll_settings ADD CONSTRAINT payroll_settings_pagamento_dia_check CHECK (pagamento_dia BETWEEN 1 AND 31);

ALTER TABLE payroll_settings DROP CONSTRAINT IF EXISTS payroll_settings_adiantamento_dia_check;
ALTER TABLE payroll_settings ADD CONSTRAINT payroll_settings_adiantamento_dia_check CHECK (adiantamento_dia BETWEEN 1 AND 31);

ALTER TABLE payroll_settings DROP CONSTRAINT IF EXISTS payroll_settings_beneficios_dia_check;
ALTER TABLE payroll_settings ADD CONSTRAINT payroll_settings_beneficios_dia_check CHECK (beneficios_dia BETWEEN 1 AND 31);

-- Dia fixo do salário: no próprio mês da competência ou no seguinte (antes desta migration, sempre o seguinte)
ALTER TABLE payroll_settings ADD COLUMN IF NOT EXISTS pagamento_mes TEXT NOT NULL DEFAULT 'seguinte'
  CHECK (pagamento_mes IN ('competencia', 'seguinte'));

-- Dia próprio dos benefícios: mês anterior, o da competência ou o seguinte (antes desta migration, sempre o seguinte)
ALTER TABLE payroll_settings ADD COLUMN IF NOT EXISTS beneficios_mes TEXT NOT NULL DEFAULT 'seguinte'
  CHECK (beneficios_mes IN ('anterior', 'competencia', 'seguinte'));

NOTIFY pgrst, 'reload schema';
