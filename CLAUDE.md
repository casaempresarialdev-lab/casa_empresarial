@AGENTS.md

# Casa Empresarial

SaaS de gestão para microempresários. Stack: Next.js (App Router) + Supabase + Tailwind.

## Arquitetura

- Multi-tenant via `company_id` em todas as tabelas
- RLS no Supabase garante isolamento por empresa
- Usuário (CPF/profile) → N empresas (CNPJ/companies) via `company_members`
- Server Actions para mutações, Server Components para leitura
- Zustand para estado client-side (modal, sidebar, empresa ativa)

## Convenções

- Usar `createClient()` de `@/lib/supabase/server` em Server Components/Actions
- Usar `createClient()` de `@/lib/supabase/client` em Client Components
- Nunca expor `SUPABASE_SERVICE_ROLE_KEY` no client
- Sempre filtrar por `company_id` nas queries (RLS já cobre, mas filtre explicitamente)
- Modais gerenciados pelo Zustand store — não criar estado local de modal
- Formulários: react-hook-form + zod schema em `lib/validations/`
- Tabelas: TanStack Table com paginação padrão (10/25/50 por página)

## Estrutura de módulos

Cada módulo tem:
- `page.tsx` — Server Component (lista)
- `components/` — Client Components (modais, formulários)
- `actions.ts` — Server Actions (CRUD)
- `queries.ts` — funções de leitura do Supabase

## Frente de Caixa (PDV)

- Página do caixa: `/operacional/caixa` (abrir, entradas/saídas de dinheiro, fechar, caixas fechados); abrir caixa em `/operacional/caixa/abrir` (operador + valor inicial, sem senha)
- Tela de venda: `/operacional/frente-de-caixa`, layout próprio; sem caixa aberto, volta para `/operacional/caixa`
- O caixa aberto é a `cash_sessions` com status `aberta` da empresa ativa aberta pelo usuário (não há mais cookie `pdv_session`)
- Permissão: `operacional.frente-de-caixa` (item "Caixa" do menu)

## Design System

- Cores em CSS variables em `globals.css`
- Componentes base em `components/ui/`
- Fontes: Inter (UI), Manrope (headings), Hind (labels especiais)
- Sidebar: 64px retraída, 240px expandida — controlada pelo Zustand store

## Banco de dados

- Migrations em `supabase/migrations/`
- Gerar types: `npx supabase gen types typescript --local > lib/supabase/types.ts`

## Comandos úteis

```bash
npm run dev                          # desenvolvimento
npx supabase db diff                 # ver diff de migrations
npx supabase gen types typescript    # gerar types do banco
```
