# Continuidade: ajustes do Rodrigo (PDF de 22 itens, dez/2026)

Documento de passagem para continuar o trabalho em outra sessão do Claude. Atualizado em **28/12/2026**, depois do Item 10.

## 1. Contexto

- O Rodrigo (dono do produto) mandou o PDF **"Prompt para o sistema real ajustes a partir do protótipo.pdf"**, que fica na pasta `C:\Jose Projetos\Casa Empresarial\`, fora do repositório. São 22 itens para deixar o sistema real igual ao protótipo dele.
- **Protótipo (referência de comportamento e de visual):**
  - artefato "Operacional · Casa Empresarial (protótipo)";
  - link https://claude.ai/artifact/Wz91jspkdA3vsxL5rxXvNp;
  - slug `f2d35aa3-a6a8-4f9a-a7de-de81c2f5bfa5`.
- **Como ler o protótipo:**
  - Use a ferramenta `read_shared_artifact`, com `offset`/`limit`. São cerca de 2.490 linhas.
  - Mapa aproximado das linhas:

    | Linhas | Conteúdo |
    |---|---|
    | 1–140 | CSS (inclui `.pv-*` do PDV e `.fz-*` das tabelas) |
    | ~640–900 | Financeiro (DFC ~835, DRE ~845–862, Configurações ~864, Frentes ~880) |
    | 900–1016 | Caixa/PDV (`cxPage`, `pdvView`) |
    | 1016+ | Ordens de serviço e vendas |

  - Quando não achar a tela no código, peça um print ao José.
- **Papéis:**
  - **José** é o dono do repositório e decide no dia a dia. Trabalha direto na `main` e é o único mexendo no código agora.
  - **Rodrigo** decide o produto.
  - **Rogel** cuida do visual.

### Rotina por item (combinada com o José)

1. Ler o item no PDF e analisar a tela atual contra o protótipo.
2. Mostrar a análise com recomendações e **esperar a decisão do José**. Não implementar antes disso.
3. Implementar e conferir com `npx tsc --noEmit -p .`. Não existe ESLint configurado, e as páginas não abrem localmente sem login.
4. Se houver migration, o José roda no Supabase.
5. Fazer commit e push na `main` **só quando o José pedir**. Rode `git fetch` antes.
   - Nunca commitar `Controle de funcionários.xlsx` nem `spec-controle-funcionarios.md`, que não são nossos.
   - A mensagem de commit termina com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
6. Anotar tudo o que o protótipo tem e o sistema não (ou o contrário) para perguntar ao Rodrigo (ver seção 5).

### Regras visuais do PDF (seção 3, valem para tudo)

- Botão de criar no canto superior direito, com "Novo"/"Nova" e sem "+".
- Salvar e Cancelar como botões, com 8 a 12 px entre botões.
- Duas ou mais ações numa linha ou num cartão vão para um menu ⋯.
- Linha que leva a outra tela é clicável por inteiro.
- Exclusão pede confirmação em um único pop-up.
- Sem cartões de KPI e sem faixa colorida lateral. Selos sempre com texto.
- Quadros de número: título pequeno e número grande centralizado.
- Item que abre outra tela abre **página, não popup**, e a página tem botão de voltar.
- O sino e a tela cheia nunca podem cobrir botões nem o caminho de navegação.
- Conferir em 1366 px e em 375 px.

## 2. Padrões de código usados nestes itens

- **Página de formulário:**
  - h1 com o nome do módulo e `Breadcrumb`.
  - Botão "Voltar para **X**": `inline-flex items-center gap-1 text-sm mb-2 hover:underline`, cor `--color-text-secondary`, ícone `chevron-left` 14.
  - h2 com título e descrição, seções `app-card p-6`, Cancelar e Salvar no fim.
  - Depois de salvar: `toast` → `router.push` → `router.refresh`.
  - Exemplo: `operacional/pedidos-compra/components/pedido-compra-form-page.tsx`.
- **Página de detalhe:**
  - Cabeçalho com título, subtítulo e selos.
  - Quadros de número `app-card p-4 text-center`.
  - Cartões com `dl` em `grid-cols-[minmax(110px,170px)_1fr]`, com "Não informado" quando vazio.
  - Exemplo: `operacional/pedidos-compra/[id]/view-pedido-compra.tsx`.
- **Tabelas:** usar `components/ui/table-styles.ts` (`TABLE_WRAPPER_CLASS`, `TH_CLASS`, `ROW_CLASS`, `ROW_STYLE`). É o visual neutro do protótipo; **não** usar o cabeçalho marrom.
- **Ações das Server Actions:** chamar direto e checar `if ('error' in r && r.error) toast.error(...)`. **Não** usar `toast.promise`, porque ele mostra sucesso mesmo quando a ação devolve `{ error }`.
- **Menus e confirmação:** `ActionMenu` (aceita `trigger` com texto, por exemplo o menu "Caixa ▾") e `ConfirmDialog`.
- **Permissões:**
  - Nas páginas, `exigirAcessoPagina('modulo.item')`; nas actions, `semAcesso(key, companyId)`.
  - O menu vem de `lib/acesso/catalogo.ts`. A `key` fica gravada nos perfis: não renomear.
- **Next 16:** `params` e `searchParams` são Promises.

## 3. O que já foi feito (todos no ar, na `main`)

| Item | O que é | Commit(s) | Decisões importantes |
|---|---|---|---|
| 1 | CRM (Marketing) | 10be694 | Quadro só leitura. Sem Responsável, Valor estimado ou motivo obrigatório. Sem excluir: Cancelar e Reativar. Origens do protótipo. Reuniões aparecem na agenda da Visão geral (migration 20261227000134). |
| 2 | Calendário Editorial | c7c0445, 9e4ba10 | Banco de Ideias e Métricas viraram abas (`?aba=ideias`/`?aba=redes`). Ficha de ideia com 22 campos. Painel abaixo do calendário (migration 20261227000135). |
| 3 | Gestão de clientes | 62fedd4 | Lembretes, 7 datas promocionais, SWOT (migration 20261227000136). |
| 4 | Planejamento Estratégico | e3d1244 | PDCA, página `/marketing/planejamento/[id]`, bloco "Principais alertas" na Visão geral (migration 20261227000137). |
| 5 | Operacional sem popup | eae4345 (Contatos), e97c43b (Produtos), 604b9a8 (Estoque), 1e850b4 (visual das tabelas), 67ef635 (Pedidos de Compra), c29a031 (Pedidos de Venda), 998c750 + d91d6b5 (Ordens de Serviço e quadro), ecff20b (quadro do CRM) | Listas em tabela, formulários `/novo` e `/[id]/editar`, páginas de detalhe. Reativar em Compras (volta para aguardando aprovação) e em Vendas (volta para orçamento). "Entregue" do pedido de venda só pelo botão Marcar entregue. Quadro de OS com colunas numeradas, "Objetivo" e página Nova coluna. |
| 6 | Botões de voltar | 48333f5 | Só faltava em Propostas. O José decidiu **não** estender para fora do Operacional por enquanto. |
| 7 | Precificação | 2f4e6ec | Página única (Item, Receita e custos, Dados do cálculo, Resultado). Preço = custo ÷ (1 − soma dos %). Aba Custos externos removida (a tabela `external_costs` continua no banco até o Item 21). |
| 8 | Caixa sem popup | 064f35b | Nova página `/operacional/caixa` e `/operacional/caixa/abrir` (operador e valor inicial, **sem senha**). Fim do cookie `pdv_session`: o caixa aberto é a `cash_sessions` com status `aberta` do usuário. Histórico de Caixa entrou na página Caixa. Menu "Frente de Caixa" virou "Caixa" (mesma key) (migration 20261228000138, `cash_sessions.operador`). |
| 9 | Frente de caixa: nomes e Fechar | 39a2449 | "Entrada/Saída de dinheiro", menu "Caixa ▾" com as 3 ações em formulário na página. Tela de venda em camada fixa por cima do menu e do sino (`frente-de-caixa/layout.tsx`, `fixed inset-0 z-[45]`). Cabeçalho em uma linha. |
| 10 | Impressão da nota | (commit de 28/12, logo após 39a2449) | `comprovante.tsx` com logo, nome e CNPJ da empresa, "Recibo sem valor fiscal", operador, itens qtd × preço, recebido e troco. Cópia por portal em `#recibo-impressao` + `@media print` no `globals.css`: só a nota, 80 mm, uma folha. Popup de Finalizar venda mantido (opção A do José). |

## 4. Onde paramos: Item 11 (Balanço), aguardando o Rodrigo

**Situação:** a análise está feita, e as decisões foram mandadas ao Rodrigo pelo WhatsApp (perguntas 28 a 33, ver seção 5). **Não implementar antes das respostas.**

### Bugs encontrados em `app/(app)/financeiro/balanco/queries.ts`

1. **Tipo errado:** filtra `tipo === 'receita'/'despesa'`, mas `transactions.tipo` é `'recebimento'/'pagamento'`.
   - A receber e a pagar ficam sempre em 0.
   - O resultado do exercício conta todo lançamento pago como despesa. Esse é o −R$ 3.182 do print.
2. **Caixa errado:**
   - Usa `getAccountBalances`, que só soma lançamentos **com `account_id`**, enquanto o Fluxo de Caixa (`fluxo-de-caixa/queries.ts`) soma todos. Daí R$ 0 no Balanço contra R$ 3.162 no Fluxo.
   - O caixa é sempre o saldo de hoje, mesmo com outro mês escolhido.
3. **PL sem origem:** não entram capital, saldo inicial das contas nem anos anteriores.

### Proposta (aguarda as respostas)

- **Tabela no modelo do DRE e do DFC do protótipo:**
  - colunas = fim de cada mês do ano escolhido, e a última = a data de referência;
  - grupos que abrem e fecham.
- **Fontes de cada linha (na data D):**

  | Linha | Fonte |
  |---|---|
  | Caixa e bancos | Saldo inicial + quitados até D (mesmo cálculo do Fluxo), aberto por conta |
  | A receber | Competência ≤ D e não recebido até D; vencendo em até 12 meses = circulante, depois = realizável a longo prazo |
  | Estoque | Quantidade × `preco_custo`. Datas passadas pela `stock_movements` (que só existe desde dez/2026; atenção: `tipo 'ajuste'` não guarda a direção) |
  | Bens (imobilizado e intangível) e empréstimos | Cadastros **novos** |
  | Capital social | Campo **novo** |
  | Lançamentos manuais | Já existem (`bp_lancamentos`); ganham data opcional |
  | A pagar | Em aberto, agrupado por categoria; cartão = `card_id` |
  | Resultado do ano | Critério do DRE (`dre/queries.ts`: pagos/conciliados por competência) |
  | Lucros acumulados | Ver a pergunta 28 |

- **Onde ficam os cadastros:** nova aba **"Balanço"** em Financeiro > Configurações (`financeiro/configuracoes/components/configuracoes-client.tsx`, que hoje tem as abas Frentes de Trabalho, Categorias e Contas e Cartões), com bens, empréstimos, capital social e ajustes manuais. Formulário na página, sem o popup `modal-bp-lancamento.tsx`.
- **Itens 12 e 13 (DRE e DFC):** a mesma tabela mês a mês (previsto × realizado, filtro de data, sem menu ⋯) pode ser componente compartilhado, se o Rodrigo aprovar (pergunta 32).

## 5. Perguntas mandadas ao Rodrigo (28/12/2026)

O texto completo está em `C:\Jose Projetos\Casa Empresarial\Mensagem para o Rodrigo - itens 1 a 11.txt`. Ele responde pelo número. **Não implementar esses pontos sem a resposta.**

- **Contatos**
  1. Ativo/Inativo com Inativar e Reativar.
  2. Dados fiscais (indicador de IE, inscrição estadual e municipal, consumidor final).
  3. Condições de venda do cliente e de compra do fornecedor.
  4. Campo de etiquetas (`tags` existe no banco).
  5. Seção "Contatos de pós-venda" na página do cliente.
- **Produtos e Serviços**
  6. Até 5 fotos, e foto em serviço.
  7. Produto inacabado com ficha técnica.
  8. Frente de trabalho no item.
  9. Fórmula da margem: (venda − custo) ÷ venda no protótipo × (venda − custo) ÷ custo no sistema.
  10. Campos de serviço (duração, responsável, garantia, assinatura).
  11. Categoria vinda da lista do Financeiro.
- **Estoque**
  12. Inventário.
  13. Tipos de acerto (perda, bonificação, remessa para evento).
- **Pedidos de Compra**
  14. Etapas do protótipo × fluxo de aprovação do sistema (mantido o do sistema).
  15. Reativar volta para aguardando aprovação.
  16. Kanban e Importar XML.
- **Pedidos de Venda**
  17. Etapas do protótipo × as do sistema (mantidas as do sistema).
  18. NF-e no pedido.
- **Ordens de Serviço**
  19. Itens vindos do cadastro de serviços.
  20. Campos exigidos pelo aviso "Faltam informações".
  21. Feedback do cliente na conclusão.
- **Precificação**
  22. A fórmula é a final? (o protótipo cita Q52)
  23. Percentuais padrão da empresa.
- **Caixa**
  24. Numerar caixas e vendas.
  25. Entrada e saída de dinheiro mexem nas contas bancárias.
  26. Um caixa por usuário × um caixa só.
  27. Finalizar venda fora do popup.
- **Balanço**
  28. Como o PL fecha:
      - **A)** lucros acumulados = o que falta para fechar (recomendado; o PDF diz "PL = Ativo − Passivo");
      - **B)** pelo DRE dos anos anteriores, mostrando a diferença.
  29. Empréstimo com cadastro simples (credor, data, saldo devedor, data final), com aviso de contagem dupla se as parcelas também forem lançadas.
  30. Depreciação fica para depois.
  31. Capital social na aba Balanço ou no Quadro Societário.
  32. Tabela reaproveitável para o DRE e o DFC.
  33. A coluna "Origem sugerida" do PDF está confirmada?

O detalhe de cada ponto (o que o protótipo tem e o sistema não), tela por tela, está anotado na mensagem e na memória do Claude do José (`project_pendencias_para_rodrigo.md`).

## 6. Próximos itens do PDF (depois do 11)

- **12. DRE pelo padrão do protótipo**
  - Por competência, mês a mês, previsto × realizado.
  - Resultado do período colorido pela folga do caixa: mais de 3 meses de despesas = saudável, de 1 a 3 = atenção, 1 ou menos = crítico (função `lvDre` no protótipo).
  - Filtro de data, padrão de cor das tabelas, sem menu ⋯.
- **13. DFC pelo padrão do protótipo:** três grupos (operacional, investimento, financiamento), filtro de data, padrão de cor, sem ⋯.
- **14. Fluxo de caixa:** filtro de período (data inicial e final) e seleção de contas. É por data de recebimento e de pagamento.
- **15. Recebimentos:** botão "Copiar link de solicitação" em uma linha, no tamanho do botão de copiar o link da Pesquisa de satisfação. O cabeçalho não pode cobrir o caminho de navegação.
- **16. Link externo:** campo para anexar documento; o anexo fica salvo no lançamento.
- **17. Links separados:** um para Recebimentos e outro para Pagamentos; cada um só cria o seu tipo.
- **18. Contas:** campo "Data inicial" no cadastro; a conta só conta movimento a partir dela.
- **19. Categorias:** lista de entradas e de saídas e página de cadastro como no protótipo.
- **20. Receita e Despesa:**
  - cadastro em páginas próprias, sem popup;
  - ícones da seção 9 do PDF;
  - "Nova receita"/"Nova despesa" sem "+".
- **21. Frentes de trabalho e Centro de Custo:**
  - Página Frentes de trabalho com o resultado por frente.
  - Página "Custos e gastos" renomeada para **"Centro de Custo"**: gastos recorrentes (gás, aluguel, combustível) que entram como despesa prevista no DRE e no DFC.
- **22. Páginas novas no menu:**
  - "Adicionar página" em cada área do menu, só para administrador.
  - 8 tipos: Cadastro, Planilha, Agenda, Kanban, Formulário, Painel, Pastas, Documento.
  - Tela Configurar e reordenar arrastando no menu.
  - Os ⋯ (Configurar, Renomear, Excluir) ficam no item do menu lateral, não no título da página.
- **Ícones e pop-ups (seção 9 do PDF):**
  - Ícones de contorno, traço fino, uma cor só.
  - Nos pop-ups, ícone em círculo de cor suave: vermelho para alerta e exclusão, verde para sucesso, amarelo para atenção, azul-acinzentado para neutro.
  - Na exclusão, "Confirmar" vermelho cheio e "Cancelar" com contorno; depois, pop-up de sucesso com um único "Ok".

## 7. Arquivos e telas tocados recentemente (para se localizar)

- **Caixa:**
  - `app/(app)/operacional/caixa/` (`page.tsx`, `abrir/page.tsx`, `components/caixa-client.tsx`, `components/abrir-caixa-page.tsx`)
  - `app/(app)/operacional/frente-de-caixa/` (`actions.ts`, `queries.ts`, `layout.tsx`, `components/pdv-client.tsx`, `formulario-caixa.tsx`, `modal-checkout.tsx`, `comprovante.tsx`)
  - `middleware.ts` (a rota antiga `/frente-de-caixa/login` redireciona para `/operacional/caixa`)
- **Precificação:** `app/(app)/operacional/precificacao/components/precificacao-client.tsx`
- **Ordens de Serviço:** `app/(app)/operacional/ordens-de-servico/` (`etapas.ts` com `OBJETIVO_ETAPA`, `nova-coluna/`)
- **Balanço (a refazer):** `app/(app)/financeiro/balanco/` (`queries.ts`, `actions.ts`, `components/balanco-client.tsx`, `modal-bp-lancamento.tsx`)
