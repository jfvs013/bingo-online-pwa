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

O schema, as políticas RLS, a view segura, os buckets e o catálogo inicial estão versionados em `supabase/migrations/` e `supabase/seed.sql`. Aplique todas as migrations pendentes em ordem cronológica antes do seed.

- Local: `supabase start` e `supabase db reset` (aplica migrations e seed).
- Remoto: vincule o projeto com `supabase link --project-ref <project-ref>` e execute `supabase db push --include-seed`.
- SQL Editor: execute `20261224000001_init.sql`, `20261224000002_profile_auth_fields.sql`, `20261224000003_rooms_rpcs.sql`, `20261224000004_cards_rpcs.sql`, `20261224000005_draw_rpcs.sql`, `20261224000006_claims_rpcs.sql`, e por último `supabase/seed.sql`.
- Roteiro de autorização: execute `supabase/tests/rls_checks.sql` contra o banco local como `postgres`; o script simula dois usuários dentro de uma transação e reverte os dados ao final.
- Cartelas: execute `supabase/tests/cards_checks.sql` contra o banco local como `postgres`; o script verifica 1.000 grades de cada modo, gera 50 cartelas únicas na mesma rodada e testa idempotência, revertendo os dados ao final.
- Sorteio: execute `supabase/tests/draw_checks.sql` contra o banco local como `postgres`; o script verifica autorização do host, intervalo mínimo, status da rodada, ausência de repetição e privacidade da grade completa.
- BINGO e rodada: execute `supabase/tests/claims_checks.sql` contra o banco local como `postgres`; o script verifica claim incompleta, rate limit, idempotência, limite de vencedores, atribuição de prêmio, encerramento por cartela cheia e reset seguro da rodada.
- No painel Supabase, mantenha desativado o acesso a canais Realtime públicos; a aplicação usa canais privados.

Não conceda acesso direto do cliente às tabelas `prizes`, `claims` ou `rounds.drawn_numbers`. Toda alteração de schema deve entrar em uma migration nova.

## Configuração de autenticação (MVP-03)

No Dashboard do Supabase, selecione **Authentication → Providers** e habilite **Email**, **Google** e **Anonymous Sign-Ins**. Para Google, configure o OAuth Client ID/Secret no provider e cadastre como callback autorizado do Google:

`https://<project-ref>.supabase.co/auth/v1/callback`

Em **Authentication → URL Configuration**, defina o Site URL de produção e adicione as URLs de redirecionamento usadas pelo app (por exemplo `http://localhost:5173/login`, `http://localhost:5173/reset-password` e as URLs de produção correspondentes). O fluxo retorna sempre a um caminho interno do app; parâmetros externos são descartados.

O perfil é criado pelo trigger do banco. O app não insere perfis: ele só atualiza `nickname` e `avatar_url`. Avatares são redimensionados para JPEG 512×512 e enviados para `avatars/{user_id}/avatar.jpg`, no bucket público com limite de 2 MB. O link salvo contém uma versão de cache para refletir substituições.

Antes de abrir o login anônimo ao público, habilite CAPTCHA e configure limites de taxa contra criação automatizada de contas em **Authentication → Settings/Security**. Os nomes das opções podem variar conforme a versão do Dashboard.

## Salas e convites (MVP-04)

A migration `20261224000003_rooms_rpcs.sql` cria as RPCs de criar e entrar em salas. A interface de convites mostra um QR Code para o link da sala e oferece código/link copiáveis, com fallback para seleção manual quando Clipboard/Share não estiver disponível.

## Sorteio e globo (MVP-06)

A migration `20261224000005_draw_rpcs.sql` implementa o sorteio e o estado da rodada no servidor. A locução e o globo do cliente apenas refletem os eventos privados do servidor; a grade completa do sorteio só é recebida e montada para o host.

O globo foi reimplementado em React/CSS com base em uma referência visual de [globo-virtual](https://github.com/andjeckson/globo-virtual). Nenhum código ou asset do projeto de referência foi copiado.
