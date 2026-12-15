-- Assinaturas — adiciona o status "cancelada" (diferente de "pausada": libera a vaga/unidade
-- de forma permanente; reativar só é permitido se ainda houver vaga disponível no item).

ALTER TABLE subscriptions DROP CONSTRAINT subscriptions_situacao_check;
ALTER TABLE subscriptions ADD CONSTRAINT subscriptions_situacao_check
  CHECK (situacao IN ('ativa', 'pausada', 'inadimplente', 'cancelada'));

NOTIFY pgrst, 'reload schema';
