-- Toda Ordem de Serviço sincroniza um Pedido de Venda vinculado (modelo do Rodrigo): a receita do
-- serviço aparece junto com as vendas de produto, sem lançamento duplicado. O vínculo é 1:1 e some
-- junto com a ordem. O pedido vinculado é somente leitura em Pedidos de Venda — a edição é pela OS.
-- UNIQUE comum (não parcial): NULL não conflita entre si, então os pedidos manuais continuam livres;
-- só precisa ser simples para o upsert (on_conflict) do PostgREST conseguir inferir o índice.
ALTER TABLE sale_orders ADD COLUMN service_order_id UUID UNIQUE REFERENCES service_orders(id) ON DELETE CASCADE;

NOTIFY pgrst, 'reload schema';
