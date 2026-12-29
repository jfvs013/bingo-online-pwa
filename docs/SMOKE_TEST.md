# MVP Smoke Test

## Antes de testar

- Confirme que as migrations `20261224000001` a `20261224000006` foram aplicadas no projeto Supabase de teste.
- Habilite Email, Google e Anonymous Sign-Ins; configure Site URL e Redirect URLs com o domínio HTTPS.
- Mantenha canais Realtime privados.
- Use um host no desktop e três jogadores em dispositivos separados: Android Chrome, iOS Safari e um quarto desktop/celular.

## Partida completa

- [ ] E-mail/senha, Google e convidado conseguem autenticar e ver o perfil.
- [ ] Host cria uma sala; jogadores entram com QR/link e o lobby lista quatro pessoas.
- [ ] Host inicia, alterna sorteio manual/automático, pausa e retoma; todos veem as mesmas pedras.
- [ ] Ative o som por gesto; confira voz pt-BR em Android e iOS.
- [ ] Com a chave de silêncio do iOS ligada ou sem voz pt-BR, confirme o fallback visual/sonoro sem erro bloqueante.
- [ ] Bloqueie a tela por alguns instantes e retorne; não deve enfileirar locuções antigas.
- [ ] Ative modo avião por alguns segundos e reconecte; confirme sincronização e retry da cartela.
- [ ] Com a mesma conta aberta em dois aparelhos, confirme que a última gravação de marcações prevalece; não há resolução/mesclagem de conflitos entre aparelhos.
- [ ] Recarregue `/room/CODIGO` durante a rodada; a rota abre sem 404 e o estado atual é recuperado.
- [ ] Faça uma reivindicação falsa: aparece como inválida, a rodada continua e não há prêmio/estatística atribuídos.
- [ ] Faça uma reivindicação válida de linha e de cartela cheia; o resultado é mostrado após a conferência e a cartela cheia encerra a rodada.
- [ ] Host inicia uma nova rodada; os quatro jogadores permanecem na sala e recebem cartelas novas.
- [ ] Em 360 px não há rolagem horizontal; em 1920×1080 o código e os controles do host são legíveis.
- [ ] Após um novo deploy, confirme que o service worker atualiza a versão antiga do app.

## Marcações offline

A fila armazena o estado final desejado da cartela no navegador. Se a mesma conta alterar a cartela em vários aparelhos, prevalece a última escrita recebida pelo servidor; não há mesclagem nem resolução de conflitos entre aparelhos.

## Segurança e observabilidade

- [ ] Repita `supabase/tests/rls_checks.sql` somente com contas de teste e depois de autorização explícita para o ambiente escolhido.
- [ ] Confirme que erros sem dados sensíveis chegam ao Sentry quando `VITE_SENTRY_DSN` está configurado.
- [ ] Inspecione o evento de teste e confirme que Authorization, apikey, tokens e URLs assinadas não aparecem.
- [ ] Busque `dist/` por `SUPABASE_SERVICE_ROLE_KEY` e `service_role`; o host do frontend recebe somente a anon/publishable key.
