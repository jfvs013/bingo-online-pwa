# Guia de Setup, Arquitetura e Deploy

Este documento reúne os detalhes técnicos e operacionais do **Bingo Online PWA**: estrutura de pastas, ambiente local, testes, aplicação das migrations no Supabase, configuração de Realtime e checklist de produção.

## Estrutura relevante

```text
src/
  app/                 roteamento, providers, estado de conexão e componentes PWA
  features/
    auth/              autenticação e redirecionamentos
    home/              página inicial
    lobby/             criar/entrar em sala e convites
    room/              tela, presença e ressincronização da sala
    cards/             cartelas, marcações e claims
    globe/             sorteio, globo e controles do host
    profile/           perfil e avatar
  lib/
    supabase/          cliente e saúde da conexão
    network/           estado de conexão e backoff
    offline/           fila e sincronização de marcações
    tts/ audio/        locução e efeitos sonoros
    observability/     eventos e sanitização para Sentry
    haptics/ wakeLock/ recursos progressivos de dispositivo
  types/               contratos de banco, domínio, RPC e Realtime
supabase/
  migrations/          migrations 20261224000001 a 20261224000006
  tests/               verificações SQL de RLS, cartelas, sorteio e claims
  seed.sql             dados iniciais
tests/
  resilience/          fila offline, reconexão e ressincronização
  integration/         cinco verificações anti-fraude contra Supabase local
  helpers/             fakes de rede e Realtime
docs/
  DEPLOY.md            guia de setup, migrations e deploy
  SMOKE_TEST.md        roteiro de validação manual
  RELEASE_V1_5.md      checklist de release V1.5
.github/
  copilot-instructions.md  convenções de desenvolvimento do repositório
```

## Desenvolvimento local

Requisitos: Node.js e npm. O repositório não declara uma versão mínima de Node no `package.json`.

1. Instale as dependências:

   ```sh
   npm install
   ```

2. Crie `.env.local` usando `.env.example` como referência e preencha:

   | Variável | Necessária | Uso |
   | --- | --- | --- |
   | `VITE_SUPABASE_URL` | Sim | URL do projeto Supabase. |
   | `VITE_SUPABASE_ANON_KEY` | Sim | Chave anon/publishable usada pelo cliente. |
   | `VITE_SENTRY_DSN` | Não | DSN para habilitar o envio de eventos ao Sentry. |

   Essas variáveis `VITE_*` são incluídas no contexto do frontend; não coloque nelas segredos. **Nunca** use `SUPABASE_SERVICE_ROLE_KEY` no cliente ou em variável `VITE_*`.

3. Inicie o servidor local:

   ```sh
   npm run dev
   ```

Scripts disponíveis em `package.json`:

```sh
npm run build       # executa tsc --noEmit e vite build
npm run lint        # executa eslint .
npm run test        # executa vitest run
npx tsc --noEmit    # checagem isolada de tipos
```

O build de produção é gerado em `dist/`. O `vercel.json` faz rewrite das rotas da SPA para `index.html`; arquivos em `/assets/` recebem cache imutável, enquanto as demais respostas recebem cabeçalho sem cache.

### Testes de integração Supabase

Os cinco testes em `tests/integration/antifraud.test.ts` precisam de um Supabase local e de duas variáveis de ambiente **do processo de teste**:

- `SUPABASE_TEST_URL` — URL local, por exemplo `http://127.0.0.1:54321`.
- `SUPABASE_TEST_ANON_KEY` — chave anon do Supabase local.

Execute `npx vitest run tests/integration/antifraud.test.ts`. O helper bloqueia URLs que não sejam loopback; não aponte esses testes para um projeto de produção. Sem as duas variáveis, os testes são pulados com aviso. Os testes SQL adicionais em `supabase/tests/` também devem ser executados apenas no banco local de teste.

## Supabase: migrations, RLS e Realtime

### Aplicação das migrations

No SQL Editor do projeto Supabase, aplique os arquivos nesta ordem, um por vez:

1. `supabase/migrations/20261224000001_init.sql`
2. `supabase/migrations/20261224000002_profile_auth_fields.sql`
3. `supabase/migrations/20261224000003_rooms_rpcs.sql`
4. `supabase/migrations/20261224000004_cards_rpcs.sql`
5. `supabase/migrations/20261224000005_draw_rpcs.sql`
6. `supabase/migrations/20261224000006_claims_rpcs.sql`

Depois das migrations, aplique `supabase/seed.sql` para carregar os dados iniciais. Não edite migrations já aplicadas; mudanças futuras de schema devem ser migrations novas e sequenciais.

> **Nota:** ao aplicar migrations pelo SQL Editor, o painel **Database → Migrations** continua vazio (ele exibe apenas o histórico enviado via Supabase CLI). Confirme a aplicação checando **Database → Tables** e **Database → Functions**.

As migrations criam tabelas, políticas RLS, Storage e RPCs. O cliente não deve gravar diretamente dados autoritativos de rodada, sorteio ou claims. As verificações SQL disponíveis são `supabase/tests/rls_checks.sql`, `cards_checks.sql`, `draw_checks.sql` e `claims_checks.sql`.

### Realtime

O cliente utiliza canais privados `room:<id>` com **Broadcast** e **Presence**, protegidos por políticas RLS em `realtime.messages`. As migrations de sorteio e claims disparam os eventos pelo Realtime.

Caso habilite também a publicação Postgres (`supabase_realtime`) para as tabelas `rooms`, `room_players`, `rounds` e `room_messages` (por exemplo, para auditoria ou clientes auxiliares que assinem `postgres_changes`), mantenha os canais públicos desativados e preserve as políticas RLS dos canais privados.

## Deploy e checklist de produção

1. **Vercel:** configure o projeto com `npm run build` como comando de build e `dist` como saída. Adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`; configure `VITE_SENTRY_DSN` somente se for usar Sentry. O endereço publicado é `https://bingo-online-pwa.vercel.app`.
2. **Supabase Auth (URLs):** habilite os providers necessários (Email, Google e Anonymous Sign-Ins). Em **Authentication → URL Configuration**, defina o **Site URL** para:
   ```text
   https://bingo-online-pwa.vercel.app
   ```
   E inclua nas **Redirect URLs**:
   ```text
   https://bingo-online-pwa.vercel.app/**
   https://bingo-online-pwa.vercel.app/reset-password
   ```
   *(Mantenha as URLs de preview geradas pela integração Vercel–Supabase, se utilizar deploys de preview.)*
3. **Google Cloud Console (OAuth):** configure Client ID e Client Secret no provider Google do Supabase. No Google Cloud Console, abra o ID do cliente OAuth 2.0 e garanta:
   - **Origens JavaScript autorizadas:** `https://bingo-online-pwa.vercel.app`
   - **URIs de redirecionamento autorizados:** `https://<seu-project-ref>.supabase.co/auth/v1/callback`
4. **SMTP transacional & `Confirm email`:** em **Authentication → Emails**, configure um provedor SMTP (ex.: Resend ou Brevo) e envie um e-mail de teste. Ative **Confirm email** somente depois de confirmar que o envio está funcionando.
5. **Verificação pré-release:** confira `npm run build`, `npm run lint` e `npm run test`; inspecione o bundle e o Cache Storage para garantir que não há segredos nem respostas sensíveis do Supabase em cache. Se usar Sentry, confira a sanitização dos eventos.
6. **Smoke test em aparelhos físicos:** valide partida completa, PWA instalado, reconexão, retorno de segundo plano e layout em Android e iOS usando [docs/SMOKE_TEST.md](./docs/SMOKE_TEST.md) e registre os resultados em [docs/RELEASE_V1_5.md](./docs/RELEASE_V1_5.md).

Não publique um deploy nem aplique migrations remotas sem autorização explícita para o ambiente escolhido.
