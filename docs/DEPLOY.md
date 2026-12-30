# Guia de setup e deploy

Este guia reúne a configuração local e os passos para preparar o Bingo Online PWA para deploy. Demonstração: [Bingo Online PWA](https://bingo-online-pwa.vercel.app).

## Setup local

1. Instale as dependências na raiz do repositório:

   ```sh
   npm install
   ```

2. Crie `.env.local` com base em `.env.example` e informe:

   | Variável | Necessária | Uso |
   | --- | --- | --- |
   | `VITE_SUPABASE_URL` | Sim | URL do projeto Supabase. |
   | `VITE_SUPABASE_ANON_KEY` | Sim | Chave anon/publishable usada pelo cliente. |
   | `VITE_SENTRY_DSN` | Não | DSN para habilitar o Sentry. |

   Não inclua `SUPABASE_SERVICE_ROLE_KEY` nem outros segredos em variáveis `VITE_*`.

3. Inicie o servidor local:

   ```sh
   npm run dev
   ```

Os scripts de verificação estão definidos em `package.json`:

```sh
npm run build
npm run lint
npm run test
npx tsc --noEmit
```

O build de produção usa `npm run build` e gera `dist/`.

## Supabase

No SQL Editor do projeto de destino, aplique as migrations em ordem:

1. `supabase/migrations/20261224000001_init.sql`
2. `supabase/migrations/20261224000002_profile_auth_fields.sql`
3. `supabase/migrations/20261224000003_rooms_rpcs.sql`
4. `supabase/migrations/20261224000004_cards_rpcs.sql`
5. `supabase/migrations/20261224000005_draw_rpcs.sql`
6. `supabase/migrations/20261224000006_claims_rpcs.sql`

Depois, aplique `supabase/seed.sql` para os dados iniciais. Revise o ambiente antes de executar qualquer alteração remota; não edite migrations já aplicadas.

O app usa Broadcast e Presence em canais privados por sala, com políticas de autorização em `realtime.messages`. Ele não assina `postgres_changes`, portanto não requer adicionar `rooms`, `room_players`, `rounds` ou `room_messages` à publicação Postgres do Realtime. Mantenha os canais públicos desativados.

## Deploy e autenticação

1. Configure o projeto Vercel para executar `npm run build` e servir o diretório `dist/`. O `vercel.json` reescreve as rotas da SPA para `index.html`.
2. Cadastre no projeto Vercel `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`. `VITE_SENTRY_DSN` é opcional. Não configure chave `service_role` no frontend ou no host.
3. No Supabase, habilite os providers necessários para o produto: Email, Google e Anonymous Sign-Ins. Em **Authentication → URL Configuration**, configure o Site URL como `https://bingo-online-pwa.vercel.app` e adicione Redirect URLs de produção, incluindo os caminhos `/login` e `/reset-password`. Inclua também os endereços locais usados no desenvolvimento, se necessário.
4. Para Google, configure Client ID e Client Secret no provider do Supabase. No Google Cloud Console, autorize o callback informado pelo Supabase para o projeto, normalmente terminado em `/auth/v1/callback`.
5. Configure SMTP transacional no Supabase para o envio de mensagens de autenticação. O repositório não fixa um provedor; serviços como Resend ou Brevo podem ser configurados externamente. Se **Confirm email** estiver habilitado, valide o fluxo de confirmação usando o SMTP configurado.
6. Antes de liberar, confira o build, lint, testes, cache do service worker e sanitização do Sentry, se habilitado. Faça validação da partida e dos recursos móveis em aparelhos físicos.

Não publique nem aplique migrations remotas sem autorização para o ambiente escolhido.

## Documentação complementar

- [README do projeto](../README.md) — visão geral, stack e comandos.
- [Smoke test](./SMOKE_TEST.md) — roteiro de validação da partida e dos dispositivos.
- [Checklist de release V1.5](./RELEASE_V1_5.md) — itens pendentes de validação e limitações conhecidas.
