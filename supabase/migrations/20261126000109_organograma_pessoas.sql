-- A Estrutura (departamentos e cargos) saiu de Minha Empresa e virou Pessoas → Organograma, com item próprio no perfil.
-- Quem tinha Minha Empresa continua editando o organograma. Pode ser executada de novo sem efeito colateral.

UPDATE access_profiles
SET permissoes = permissoes || '["pessoas.organograma"]'::jsonb
WHERE permissoes ? 'sistema.empresa'
  AND NOT permissoes ? 'pessoas.organograma';
