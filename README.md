# Bingo Online PWA

Aplicação de bingo multiplayer recreativo, mobile-first, com partidas de **75 ou 90 bolas**, salas privadas e estado autoritativo no Supabase.

> **Status:** V1.5 em validação final · **Demo:** [bingo-online-pwa.vercel.app](https://bingo-online-pwa.vercel.app)

## Motivação e ideia

O **Bingo Online PWA** nasceu como um **projeto de estudo prático** para aprofundar arquitetura full-stack moderna: Progressive Web Apps (PWA), comunicação em tempo real, segurança aplicada diretamente no banco de dados e resiliência em dispositivos móveis.

A proposta é reunir amigos em uma partida online sem complicação: o host cria uma sala privada e compartilha o código ou QR Code; os participantes entram no lobby e acompanham o estado sincronizado. Durante a rodada, o servidor sorteia as pedras, os clientes atualizam as cartelas com feedback tátil/sonoro (incluindo locução via TTS) e o banco valida os pedidos de **BINGO** de forma autoritativa.

## Principais funcionalidades

- **Salas privadas multiplayer:** criação e entrada via código curto ou QR Code gerado sob demanda.
- **Cartelas 75 e 90 bolas:** sincronização em tempo real com Broadcast e Presence via Supabase Realtime.
- **Sorteio autoritativo e anti-fraude:** geração de cartelas, sorteio e validação de claims executados via RPCs no PostgreSQL.
- **Experiência mobile-first / PWA:** instalável na tela inicial, atualização controlada do service worker, suporte a áudio/TTS, haptics e wake lock progressivo.
- **Resiliência de rede:** reconexão com backoff, reconciliação de snapshot ao retornar ao primeiro plano e fila local de marcações offline.
- **Perfil, estatísticas e conquistas:** registro de partidas, prêmios, avatares e histórico do jogador.
- **Observabilidade opcional:** integração com Sentry com sanitização de eventos e breadcrumbs.

## Decisões de engenharia e trade-offs

- **Estado autoritativo no banco (RPCs + RLS):** sorteio, criação de cartelas e validação de claims acontecem via RPCs no PostgreSQL. Isso reduz o risco de fraude no cliente e centraliza a regra de negócio onde os dados vivem.
- **Carregamento sob demanda (`qrcode.react`):** a biblioteca de geração de QR Code fica em chunk lazy para não pesar o bundle inicial do lobby e manter o carregamento rápido em redes móveis.
- **Resiliência sem mascarar falhas de escrita:** leituras idempotentes podem repetir com timeout cancelável e marcações ficam em fila local offline; operações de escrita (como sorteio e reset) não são repetidas automaticamente para evitar duplicidade — em timeout, o app reconcilia o snapshot.
- **Escopo explícito da V1.5:** a queda de conexão do host ainda não pausa a rodada automaticamente; essa melhoria, junto com testes de carga (50 jogadores) e E2E completo, fica registrada como evolução pós-release.

## Stack resumida

- **Frontend & Build:** React 18, TypeScript, Vite, Tailwind CSS 4, `vite-plugin-pwa` (Workbox), `qrcode.react` (lazy), TanStack Query, Zustand, Framer Motion e `lucide-react`.
- **Backend & Tempo Real:** Supabase (PostgreSQL, Auth com e-mail/Google/convidado, RLS, RPCs, Storage e Realtime com canais privados).
- **Testes & Qualidade:** Vitest (incluindo suíte de resiliência), React Testing Library, ESLint e `tsc`.
- **Observabilidade & Deploy:** Sentry (`@sentry/react`), Vercel, Google Cloud Console (OAuth) e SMTP transacional.

## Como rodar localmente

```sh
npm install
cp .env.example .env.local # preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
npm run dev
```

Para a **estrutura completa do repositório**, comandos de teste, ordem das migrations do Supabase, configuração de Realtime e checklist de deploy/SMTP/OAuth, consulte **[docs/DEPLOY.md](./docs/DEPLOY.md)**.

## Documentação complementar

- **[docs/DEPLOY.md](./docs/DEPLOY.md):** guia completo de setup, estrutura, migrations e deploy.
- **[docs/SMOKE_TEST.md](./docs/SMOKE_TEST.md):** roteiro de validação manual em dispositivos móveis.
- **[docs/RELEASE_V1_5.md](./docs/RELEASE_V1_5.md):** checklist e limitações conhecidas da release V1.5.
