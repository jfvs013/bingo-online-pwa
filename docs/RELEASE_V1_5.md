# Checklist de release — V1.5

Não publique em produção nem crie uma tag sem confirmação explícita.

## Verificações automatizadas e artefato

- [ ] `npx tsc --noEmit` concluído sem erros.
- [ ] `npm run build` concluído sem erros e sem avisos de chunk acima de 500 kB.
- [ ] `npx vitest run` concluído sem falhas; testes de resiliência passaram em três execuções consecutivas.
- [ ] `npm run lint` concluído sem erros.
- [ ] Build revisado para garantir que nenhum segredo ou `SUPABASE_SERVICE_ROLE_KEY` foi incluído.
- [ ] Cache Storage inspecionado: nenhuma resposta ou mutação Supabase, requisição com Authorization ou URL assinada foi armazenada.
- [ ] Evento de teste do Sentry inspecionado e sanitizado, sem tokens, Authorization, apikey ou URLs assinadas.

## Banco, dispositivos e operação

- [ ] Migrations pendentes revisadas e aplicadas somente no ambiente aprovado; nenhuma migration aplicada foi editada.
- [ ] Matriz em [SMOKE_TEST.md](./SMOKE_TEST.md) preenchida com resultados de Android Chrome e iOS Safari, navegador e PWA instalado.
- [ ] Partida final com quatro pessoas concluída em dispositivos físicos.
- [ ] Procedimento de rollback revisado: voltar ao deploy anterior e considerar clientes ainda executando o Service Worker antigo; publicar uma atualização compatível do worker e comunicar os usuários antes de remover assets antigos.

## Limitações conhecidas

- A queda de conexão do host não pausa a rodada automaticamente.
- Teste de carga com 50 jogadores por sala não foi executado nesta fase.
- Testes E2E completos não foram executados nesta fase.
- Comportamento de suspensão, encerramento em segundo plano e chave física de silêncio do iOS depende de validação em aparelho real; DevTools não substitui esses testes.

## Aprovação

- Ambiente validado: ____________________
- Responsável: ____________________
- Data: ____________________
- Confirmação explícita para publicar/tag: ____________________
