# .github/copilot-instructions.md

Instruções persistentes para o GitHub Copilot no repositório **Bingo Online PWA**.

## Stack e Convenções de Código
- **Stack:** React 18+, Vite, TypeScript (`strict: true`), Tailwind CSS, `vite-plugin-pwa`, Framer Motion, Zustand, TanStack Query, `lucide-react`, Supabase (Auth, Postgres + RLS, Realtime Broadcast/Presence, RPC/Edge Functions, Storage), Vitest, Playwright.
- **TypeScript:** proibido `any`; tipar contratos de RPC, `cards`, `prizes`, `claims` e eventos Broadcast em `src/types/`.
- **Idioma e Commits:** UI, documentação, comentários relevantes e mensagens de commit 100% em **PT-BR** (padrão Conventional Commits).
- **Estrutura:** componentes funcionais em `src/features/{auth,lobby,room,globe,cards,profile}`, utilitários em `src/lib/{supabase,tts,audio}`, migrations em `supabase/migrations/`.
- **Escopo negativo:** não implementar modo LAN/offline completo (apenas resiliência/fila local para reconexão em rede instável), apostas reais, moderação pesada ou fluxos jurídicos de LGPD.

## Contratos Oficiais
- **Tabelas:** `profiles`, `host_presets`, `rooms`, `room_players`, `rounds`, `cards`, `prizes`, `claims`, `achievements`, `user_achievements`, `room_messages`; view: `public_prizes`.
- **RPCs:** `create_room`, `join_room_by_code`, `draw_next_stone`, `claim_bingo`, `get_room_snapshot`, `get_prize_signed_url`, `reset_round`, `reset_room_stats`.
- **Eventos Realtime:** `STONE_DRAWN`, `ROOM_STATUS_CHANGED`, `BINGO_CHECKING`, `BINGO_RESULT`, `REACTION_SENT`, `CHAT_MESSAGE`, `PLAYER_MODERATED`; Presence é `PresenceState`.
- **Banco e Migrations:** toda mudança de schema, função, política ou view deve ser registrada em `supabase/migrations/`. As migrations **`20261224000001_init.sql` até `20261224000006_claims_rpcs.sql`** já existem; qualquer nova migration deve seguir a numeração sequencial a partir de `000007` (evitar recriar tabelas/RPCs existentes sem necessidade explícita).
- **Árvore base:** `src/app/`, `src/features/{auth,lobby,room,globe,cards,profile}/`, `src/lib/{supabase,tts,audio}/`, `src/types/` e `supabase/migrations/`.

## Segurança, Concorrência e Regras Inegociáveis
- **Zero lógica autoritativa no frontend:** sorteio de pedras, validação de BINGO, reset de rodada/estatísticas e contabilidade de vitórias/prêmios ocorrem exclusivamente via RPC/Edge Function no Postgres. Nunca escrever direto em `rounds.drawn_numbers` ou `claims`.
- **Enum de status unificado:** usar sempre `'lobby' | 'playing' | 'paused' | 'finished'` tanto em `rooms` quanto em `rounds`.
- **Locks e idempotência:** `draw_next_stone` e `claim_bingo` devem usar `FOR UPDATE` na linha da rodada; `claim_bingo` exige `idempotency_key` para evitar prêmios/estatísticas duplicadas.
- **Anti-spoiler de prêmios:** nunca ler `prizes.storage_path` diretamente no cliente; usar a view `public_prizes` e `get_prize_signed_url`. Prêmios `cash` não aceitam upload de foto e usam animação `JACKPOT`.
- **Segredos e logs:** nunca expor `SUPABASE_SERVICE_ROLE_KEY` com prefixo `VITE_` e nunca logar tokens de sessão ou *signed URLs* de prêmios no console/Sentry.
- **Visibilidade do host e limites:** grade completa (1–75 / 1–90) apenas para `host_id`. Máximo: 50 jogadores/sala, 1–5 cartelas/jogador, 1–6 pedras no histórico recente, 3 `host_presets` por host.

## Resiliência, Mobile-First e Performance (Fase 2 — V1.5)
- **Rede instável e Realtime:** implementar reconexão com backoff exponencial, resync automático de estado/snapshot ao reconectar ou retornar do background (`visibilitychange`), e cleanup seguro de canais no `StrictMode`.
- **Offline leve / Fila local:** marcações de cartela feitas durante queda de internet devem ser preservadas localmente e sincronizadas de forma idempotente ao reconectar.
- **PWA e Service Worker:** nunca cachear respostas sensíveis/mutações do Supabase; preferir atualização controlada com aviso discreto ao usuário.
- **Bundle e renderização:** buscar code splitting / lazy loading para eliminar avisos de chunk JS acima de 500 kB e evitar re-renders desnecessários nas cartelas e no globo durante sorteios.
- **Ergonomia mobile (360px+):** respeitar `safe-area-inset-*` (notch/barras iOS e Android), manter alvos de toque `>= 44px`, usar `navigator.vibrate` apenas como melhoria progressiva (com fallback no iOS) e garantir Wake Lock com fallback discreto.

## Isolamento de Áudio e TTS
- Centralizar locução em `src/lib/tts` e efeitos/fallback em `src/lib/audio`.
- Ao receber `STONE_DRAWN`, calcular `lagSec = (Date.now() - drawn_at_server_ms) / 1000`; se `lagSec > min_delay_sec * 0.7`, descartar a locução atrasada e renderizar apenas a pedra atual.
- Desbloquear `AudioContext` / `speechSynthesis` em gesto explícito do usuário para evitar bloqueio de autoplay no **iOS Safari** e **Android Chrome**.

## UI/UX e Execução
- **Mobile-first:** layouts responsivos para celular (cartelas 1–5 com alternância rápida) e legíveis em desktop/TV para o host; acessibilidade básica (foco, contraste, `aria-label`).
- **Execução cirúrgica:** alterar apenas os arquivos necessários para a tarefa `[ID]`; não adicionar dependências fora da stack definida sem justificativa explícita.
- **Encerramento obrigatório:** rodar/citar `npx tsc --noEmit`, `npm run build`, `npx vitest run` e `npm run lint` (quando aplicável) e listar o que testar manualmente.