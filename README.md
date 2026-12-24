# Bingo Online PWA

Aplicação de bingo multiplayer recreativo, mobile-first, com React, Vite, TypeScript, Tailwind CSS e Supabase.

## Requisitos

- Node.js 20.19+ e npm
- Projeto Supabase com URL e anon/publishable key

## Desenvolvimento

1. Copie `.env.example` para `.env.local`.
2. Preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
3. Execute `npm install` e `npm run dev`.

O cliente usa somente a anon/publishable key no frontend. Nunca configure `SUPABASE_SERVICE_ROLE_KEY` com prefixo `VITE_`.

## Verificações

- `npx tsc --noEmit`
- `npm run build`
- `npx vitest run`
- `npm run lint`

O build de produção gera os artefatos PWA em `dist/`. Respostas das rotas Supabase REST, Auth e Realtime não são armazenadas em cache pelo service worker.

## Banco de dados

O schema, as políticas RLS, a view segura, os buckets e o catálogo inicial estão versionados em `supabase/migrations/` e `supabase/seed.sql`.

- Local: `supabase start` e `supabase db reset` (aplica migrations e seed).
- Remoto: vincule o projeto com `supabase link --project-ref <project-ref>` e execute `supabase db push --include-seed`.
- Roteiro de autorização: execute `supabase/tests/rls_checks.sql` contra o banco local como `postgres`; o script simula dois usuários dentro de uma transação e reverte os dados ao final.
- No painel Supabase, mantenha desativado o acesso a canais Realtime públicos; a aplicação usa canais privados.

Não conceda acesso direto do cliente às tabelas `prizes`, `claims` ou `rounds.drawn_numbers`. Toda alteração de schema deve entrar em uma migration nova.
