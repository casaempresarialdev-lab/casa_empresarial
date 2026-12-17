-- Menu lateral — construtor de páginas customizadas (item 10 do raio-x do Rodrigo, versão dele:
-- 5 grupos fixos do menu — admin, financeiro, pessoas, operacional, marketing — sem criar grupo
-- novo, e 6 tipos de página: lista com cadastro, kanban, formulário (com link público opcional),
-- painel de indicadores, pastas de documentos e página de texto. Schema de cada página (colunas,
-- etapas, indicadores, texto) fica em `config` JSONB porque é definido pelo usuário em tempo de
-- execução, não em tempo de compilação — não dá pra modelar em colunas fixas.

CREATE TABLE custom_pages (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  grupo       TEXT NOT NULL CHECK (grupo IN ('admin', 'financeiro', 'pessoas', 'operacional', 'marketing')),
  tipo        TEXT NOT NULL CHECK (tipo IN ('lista', 'kanban', 'form', 'painel', 'docs', 'texto')),
  nome        TEXT NOT NULL,
  ordem       INTEGER NOT NULL DEFAULT 0,
  -- Formato por tipo (ver lib/menu-customizado/types.ts):
  --   lista/form: { nomeSingular, campos: [{id,nome,tipo,opcoes?,obrigatorio}], linkPublicoAtivo? }
  --   kanban:     { nomeSingular, mostrarValor, etapas: [{id,nome}] }
  --   painel:     { indicadores: [{id,nome,fonte,valorManual?,paginaRefId?,campoRefId?,nota?}] }
  --   texto:      { titulo, texto, links: [{nome,url}] }
  --   docs:       não usa config (pastas ficam em custom_page_folders)
  config      JSONB NOT NULL DEFAULT '{}'::jsonb,
  link_publico_token UUID UNIQUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER custom_pages_updated_at BEFORE UPDATE ON custom_pages
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE custom_pages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "custom_pages_policy" ON custom_pages USING (is_company_member(company_id));
CREATE INDEX idx_custom_pages_company ON custom_pages (company_id, grupo, ordem);

-- Registros das páginas de lista, kanban (cartão) e formulário (resposta). `etapa` só é usado
-- pelo kanban (guarda o id da etapa, de config.etapas); `via` marca respostas de formulário
-- enviadas pelo link público, sem autenticação.
CREATE TABLE custom_page_records (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id     UUID NOT NULL REFERENCES custom_pages(id) ON DELETE CASCADE,
  company_id  UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  etapa       TEXT,
  dados       JSONB NOT NULL DEFAULT '{}'::jsonb,
  ordem       INTEGER NOT NULL DEFAULT 0,
  via         TEXT CHECK (via IS NULL OR via = 'link'),
  created_by  UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER custom_page_records_updated_at BEFORE UPDATE ON custom_page_records
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE custom_page_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "custom_page_records_policy" ON custom_page_records USING (is_company_member(company_id));
CREATE INDEX idx_custom_page_records_page ON custom_page_records (page_id, ordem);

-- Pastas e documentos da página do tipo "Pastas de documentos"
CREATE TABLE custom_page_folders (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id     UUID NOT NULL REFERENCES custom_pages(id) ON DELETE CASCADE,
  company_id  UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  nome        TEXT NOT NULL,
  ordem       INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE custom_page_folders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "custom_page_folders_policy" ON custom_page_folders USING (is_company_member(company_id));
CREATE INDEX idx_custom_page_folders_page ON custom_page_folders (page_id, ordem);

CREATE TABLE custom_page_documents (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id        UUID NOT NULL REFERENCES custom_pages(id) ON DELETE CASCADE,
  folder_id      UUID NOT NULL REFERENCES custom_page_folders(id) ON DELETE CASCADE,
  company_id     UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  nome           TEXT NOT NULL,
  data_documento DATE,
  arquivo_path   TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE custom_page_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "custom_page_documents_policy" ON custom_page_documents USING (is_company_member(company_id));
CREATE INDEX idx_custom_page_documents_folder ON custom_page_documents (folder_id);

NOTIFY pgrst, 'reload schema';
