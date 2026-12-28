-- Marketing — Gestão de clientes, item 3 do PDF do Rodrigo (dez/2026), copiando o protótipo.
-- A página tem 3 abas: Jornada do cliente, Pós-venda e Matriz SWOT. Quase tudo é calculado com
-- dados que já existem (leads do CRM, pedidos de venda, recebimentos e contatos). Só o pós-venda
-- precisa guardar coisas novas:
--   posvenda_contatos   → "Contatos realizados" (agradecimento, pedido de avaliação, oferta de recompra)
--   datas_promocionais  → datas que geram lembrete. Cada empresa começa com as 7 do protótipo,
--                         que se repetem todo ano; as que a empresa cadastra valem só uma vez.
--   lembretes_feitos    → lembretes marcados como feitos (a chave identifica o lembrete calculado)
-- Pode ser executada de novo sem efeito colateral.

-- ------------------------------------------------------------
-- Contatos de pós-venda
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS posvenda_contatos (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id     UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  contact_id     UUID REFERENCES contacts(id) ON DELETE SET NULL,
  -- Nome guardado junto: o registro continua legível se o contato for apagado
  cliente_nome   TEXT NOT NULL,
  tipo           TEXT NOT NULL CHECK (tipo IN ('agradecimento', 'pedido_avaliacao', 'oferta_recompra')),
  data           DATE NOT NULL,
  feito_por      TEXT NOT NULL,
  observacao     TEXT,
  -- Lembrete que este contato resolveu (ex.: pc:<venda>:7), quando registrado pelo ⋮ do lembrete
  lembrete_chave TEXT,
  created_by     UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE posvenda_contatos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "posvenda_contatos_policy" ON posvenda_contatos;
CREATE POLICY "posvenda_contatos_policy" ON posvenda_contatos USING (is_company_member(company_id));
CREATE INDEX IF NOT EXISTS idx_posvenda_contatos_company ON posvenda_contatos (company_id, data DESC);

-- ------------------------------------------------------------
-- Datas promocionais
-- Fixa no ano: mes + dia (ex.: Natal 12/25).
-- Dia da semana no mês: mes + semana (1ª, 2ª...) + dia_semana (0 = domingo) + deslocamento em dias
--   (Black Friday = 4ª quinta de novembro + 1 dia).
-- Cadastrada pela empresa: data (vale só naquele dia).
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS datas_promocionais (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id    UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  nome          TEXT NOT NULL,
  mes           INT CHECK (mes BETWEEN 1 AND 12),
  dia           INT CHECK (dia BETWEEN 1 AND 31),
  semana        INT CHECK (semana BETWEEN 1 AND 5),
  dia_semana    INT CHECK (dia_semana BETWEEN 0 AND 6),
  deslocamento  INT NOT NULL DEFAULT 0,
  data          DATE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (data IS NOT NULL OR (mes IS NOT NULL AND (dia IS NOT NULL OR (semana IS NOT NULL AND dia_semana IS NOT NULL))))
);
ALTER TABLE datas_promocionais ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "datas_promocionais_policy" ON datas_promocionais;
CREATE POLICY "datas_promocionais_policy" ON datas_promocionais USING (is_company_member(company_id));
CREATE INDEX IF NOT EXISTS idx_datas_promocionais_company ON datas_promocionais (company_id);

-- As 7 datas do protótipo
CREATE OR REPLACE FUNCTION criar_datas_promocionais_padrao(p_company UUID) RETURNS void
LANGUAGE sql AS $$
  INSERT INTO datas_promocionais (company_id, nome, mes, dia, semana, dia_semana, deslocamento) VALUES
    (p_company, 'Dia das Mães',      5,  NULL, 2,    0,    0),
    (p_company, 'Dia dos Namorados', 6,  12,   NULL, NULL, 0),
    (p_company, 'Dia dos Pais',      8,  NULL, 2,    0,    0),
    (p_company, 'Dia do Cliente',    9,  15,   NULL, NULL, 0),
    (p_company, 'Dia das Crianças',  10, 12,   NULL, NULL, 0),
    (p_company, 'Black Friday',      11, NULL, 4,    4,    1),
    (p_company, 'Natal',             12, 25,   NULL, NULL, 0);
$$;

-- Empresas que já existem (só as que ainda não têm nenhuma data, para não duplicar ao rodar de novo)
SELECT criar_datas_promocionais_padrao(c.id)
FROM companies c
WHERE NOT EXISTS (SELECT 1 FROM datas_promocionais d WHERE d.company_id = c.id);

-- Empresas novas já nascem com as 7 datas
CREATE OR REPLACE FUNCTION trg_companies_datas_promocionais() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM criar_datas_promocionais_padrao(NEW.id);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS companies_datas_promocionais ON companies;
CREATE TRIGGER companies_datas_promocionais AFTER INSERT ON companies
  FOR EACH ROW EXECUTE FUNCTION trg_companies_datas_promocionais();

-- ------------------------------------------------------------
-- Lembretes feitos
-- Chaves: pc:<venda>:<7|30|90> · an:c:<contato>:<ano> · an:l:<lead>:<ano> · pr:<data promocional>:<ano>
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS lembretes_feitos (
  company_id  UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  chave       TEXT NOT NULL,
  feito_em    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (company_id, chave)
);
ALTER TABLE lembretes_feitos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "lembretes_feitos_policy" ON lembretes_feitos;
CREATE POLICY "lembretes_feitos_policy" ON lembretes_feitos USING (is_company_member(company_id));

NOTIFY pgrst, 'reload schema';
