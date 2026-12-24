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
