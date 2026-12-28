-- Calendário Editorial igual ao protótipo do Rodrigo (item 2 do PDF de dez/2026):
-- uma página com as abas Agenda, Ideias e Redes sociais.
-- Em 27/12/2026 havia 1 publicação (instagram/post/ideia), 0 ideias e 0 métricas: as mudanças de lista são seguras.

-- ------------------------------------------------------------
-- Publicações (editorial_calendar): listas do protótipo
-- Redes: Instagram, Facebook, TikTok, LinkedIn, YouTube, Site
-- Formatos: Post, Stories, Reels, Vídeo, Artigo, E-mail
-- Status: o id 'ideia' continua e aparece como "A fazer"
-- ------------------------------------------------------------
UPDATE editorial_calendar SET canal = 'site' WHERE canal = 'blog';
UPDATE editorial_calendar SET canal = NULL WHERE canal IN ('whatsapp', 'email', 'outro');
UPDATE editorial_calendar SET formato = NULL WHERE formato = 'outro';

ALTER TABLE editorial_calendar DROP CONSTRAINT IF EXISTS editorial_calendar_canal_check;
ALTER TABLE editorial_calendar ADD CONSTRAINT editorial_calendar_canal_check
  CHECK (canal IN ('instagram', 'facebook', 'tiktok', 'linkedin', 'youtube', 'site'));

ALTER TABLE editorial_calendar DROP CONSTRAINT IF EXISTS editorial_calendar_formato_check;
ALTER TABLE editorial_calendar ADD CONSTRAINT editorial_calendar_formato_check
  CHECK (formato IN ('post', 'stories', 'reels', 'video', 'artigo', 'email'));

-- ------------------------------------------------------------
-- Ideias (ideias_marketing): ficha de conteúdo completa do protótipo
-- ------------------------------------------------------------
ALTER TABLE ideias_marketing DROP CONSTRAINT IF EXISTS ideias_marketing_status_check;
UPDATE ideias_marketing SET status = 'agendado' WHERE status = 'promovida';
UPDATE ideias_marketing SET status = 'ideia' WHERE status = 'descartada';
ALTER TABLE ideias_marketing ADD CONSTRAINT ideias_marketing_status_check
  CHECK (status IN ('ideia', 'fazendo', 'feito', 'agendado', 'publicado'));

ALTER TABLE ideias_marketing DROP CONSTRAINT IF EXISTS ideias_marketing_formato_check;
UPDATE ideias_marketing SET formato = NULL WHERE formato = 'outro';
ALTER TABLE ideias_marketing ADD CONSTRAINT ideias_marketing_formato_check
  CHECK (formato IN ('post', 'stories', 'reels', 'video', 'artigo', 'email'));

ALTER TABLE ideias_marketing ADD COLUMN IF NOT EXISTS data DATE;
ALTER TABLE ideias_marketing ADD COLUMN IF NOT EXISTS dia_semana TEXT;
ALTER TABLE ideias_marketing ADD COLUMN IF NOT EXISTS rede TEXT;
ALTER TABLE ideias_marketing ADD COLUMN IF NOT EXISTS fase TEXT;
ALTER TABLE ideias_marketing ADD COLUMN IF NOT EXISTS tipo_gancho TEXT;
ALTER TABLE ideias_marketing ADD COLUMN IF NOT EXISTS gancho TEXT;
ALTER TABLE ideias_marketing ADD COLUMN IF NOT EXISTS roteiro TEXT;
ALTER TABLE ideias_marketing ADD COLUMN IF NOT EXISTS cta TEXT;
ALTER TABLE ideias_marketing ADD COLUMN IF NOT EXISTS legenda TEXT;
ALTER TABLE ideias_marketing ADD COLUMN IF NOT EXISTS link TEXT;
ALTER TABLE ideias_marketing ADD COLUMN IF NOT EXISTS visualizacoes INT;
ALTER TABLE ideias_marketing ADD COLUMN IF NOT EXISTS salvamentos INT;
ALTER TABLE ideias_marketing ADD COLUMN IF NOT EXISTS compartilhamentos INT;
ALTER TABLE ideias_marketing ADD COLUMN IF NOT EXISTS novos_seguidores INT;
ALTER TABLE ideias_marketing ADD COLUMN IF NOT EXISTS analise TEXT;
ALTER TABLE ideias_marketing ADD COLUMN IF NOT EXISTS estrategia TEXT;
ALTER TABLE ideias_marketing ADD COLUMN IF NOT EXISTS objetivo TEXT;
ALTER TABLE ideias_marketing ADD COLUMN IF NOT EXISTS comentarios INT;
ALTER TABLE ideias_marketing ADD COLUMN IF NOT EXISTS visitas_perfil INT;

-- A antiga coluna "notas" vira o roteiro
UPDATE ideias_marketing SET roteiro = notas WHERE roteiro IS NULL AND notas IS NOT NULL;

-- ------------------------------------------------------------
-- Redes sociais (metricas_redes_sociais): comentários, curtidas, rede "Site"
-- e engajamento como número (interações), não mais em %
-- ------------------------------------------------------------
ALTER TABLE metricas_redes_sociais DROP CONSTRAINT IF EXISTS metricas_redes_sociais_rede_check;
DELETE FROM metricas_redes_sociais WHERE rede = 'outro';
ALTER TABLE metricas_redes_sociais ADD CONSTRAINT metricas_redes_sociais_rede_check
  CHECK (rede IN ('instagram', 'facebook', 'tiktok', 'linkedin', 'youtube', 'site'));

ALTER TABLE metricas_redes_sociais ALTER COLUMN engajamento TYPE INT USING ROUND(engajamento)::INT;
ALTER TABLE metricas_redes_sociais ADD COLUMN IF NOT EXISTS comentarios INT;
ALTER TABLE metricas_redes_sociais ADD COLUMN IF NOT EXISTS curtidas INT;

NOTIFY pgrst, 'reload schema';
