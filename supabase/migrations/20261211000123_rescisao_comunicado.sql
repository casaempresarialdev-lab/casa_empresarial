-- Comunicado de desligamento por e-mail, enviado ao registrar o aviso prévio.
-- Texto e assunto configuráveis em Pessoas → Configurações → Rescisão (vazios: o padrão do sistema).

ALTER TABLE termination_settings ADD COLUMN IF NOT EXISTS comunicado_notificar BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE termination_settings ADD COLUMN IF NOT EXISTS comunicado_assunto TEXT;
ALTER TABLE termination_settings ADD COLUMN IF NOT EXISTS comunicado_modelo TEXT;

-- Registro do envio na rescisão
ALTER TABLE employee_terminations ADD COLUMN IF NOT EXISTS comunicado_enviado_em TIMESTAMPTZ;

NOTIFY pgrst, 'reload schema';
