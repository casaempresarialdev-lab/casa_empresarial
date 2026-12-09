-- Operacional 2.0 — Etapa 1 ("entra agora"): campos aditivos em Contatos e Produtos a partir do
-- documento novo da Carol, decidido com o Rodrigo em 09/12/2026. Mantém o padrão visual do Rogel
-- (cartões + modal) — só acrescenta campos, sem reestruturar nada que já existe.

-- ------------------------------------------------------------
-- CONTATOS
-- ------------------------------------------------------------
ALTER TABLE contacts ADD COLUMN nome_fantasia TEXT;
ALTER TABLE contacts ADD COLUMN data_nascimento_abertura DATE;
ALTER TABLE contacts ADD COLUMN email_notas TEXT;
ALTER TABLE contacts ADD COLUMN whatsapp TEXT;
ALTER TABLE contacts ADD COLUMN site TEXT;
ALTER TABLE contacts ADD COLUMN pessoa_contato TEXT;
ALTER TABLE contacts ADD COLUMN cargo_contato TEXT;
-- Mesmo formato de `endereco` (logradouro, numero, complemento, bairro, cidade, uf, cep, codigo_ibge);
-- null = entrega no mesmo endereço do cadastro.
ALTER TABLE contacts ADD COLUMN endereco_entrega JSONB;
ALTER TABLE contacts ADD COLUMN lgpd_autorizado BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE contacts ADD COLUMN pix TEXT;
-- {banco, agencia, conta, tipo_conta}
ALTER TABLE contacts ADD COLUMN dados_bancarios JSONB;
ALTER TABLE contacts ADD COLUMN como_conheceu TEXT;

-- ------------------------------------------------------------
-- PRODUTOS
-- ------------------------------------------------------------
ALTER TABLE products ADD COLUMN marca TEXT;
ALTER TABLE products ADD COLUMN preco_promocional NUMERIC(12,2);
ALTER TABLE products ADD COLUMN peso_kg NUMERIC(10,3);
ALTER TABLE products ADD COLUMN altura_cm NUMERIC(10,2);
ALTER TABLE products ADD COLUMN largura_cm NUMERIC(10,2);
ALTER TABLE products ADD COLUMN profundidade_cm NUMERIC(10,2);
ALTER TABLE products ADD COLUMN cfop TEXT;
ALTER TABLE products ADD COLUMN csosn TEXT;
ALTER TABLE products ADD COLUMN controle_estoque BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE products ADD COLUMN local_estoque TEXT;
ALTER TABLE products ADD COLUMN validade DATE;
ALTER TABLE products ADD COLUMN prazo_reposicao_dias INT;
ALTER TABLE products ADD COLUMN fornecedor_principal_id UUID REFERENCES contacts(id) ON DELETE SET NULL;

CREATE INDEX idx_products_fornecedor_principal ON products (fornecedor_principal_id);

NOTIFY pgrst, 'reload schema';
