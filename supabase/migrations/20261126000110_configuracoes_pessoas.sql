-- Configurações virou Personalização (menu do usuário); admissão, rescisão, folha e férias foram para Pessoas → Configurações,
-- com item próprio no perfil. Quem tinha Configurações continua com as duas. Pode ser executada de novo sem efeito colateral.

UPDATE access_profiles
SET permissoes = permissoes || '["pessoas.configuracoes"]'::jsonb
WHERE permissoes ? 'sistema.configuracoes'
  AND NOT permissoes ? 'pessoas.configuracoes';
