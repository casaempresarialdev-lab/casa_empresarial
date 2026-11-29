-- E-mails da contabilidade (separados por vírgula): preenchidos no envio da admissão ou da rescisão
-- e lembrados para as próximas vezes.

ALTER TABLE companies ADD COLUMN IF NOT EXISTS contabilidade_emails TEXT;
