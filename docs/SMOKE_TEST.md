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

## Performance e atualização do PWA — V1.5-03

- [ ] Execute `npm run build` e confirme que nenhum chunk JavaScript minificado excede 500 kB.
- [ ] No DevTools > Network, com cache desabilitado, confirme os arquivos efetivamente carregados na primeira tela e compare com a referência de 615,59 kB (184,18 kB gzip).
- [ ] No React DevTools Profiler, grave uma rodada com sorteios em sequência; confirme que `CardPanel` e as células da cartela não são renderizados por uma mudança isolada da pedra atual.
- [ ] Publique uma versão nova enquanto a anterior está aberta; confirme o aviso “Nova versão disponível”, que “Depois” não atualiza a página e que “Atualizar” só aplica a versão após a aceitação.
- [ ] Durante uma rodada, aceite a atualização e confirme que a tela pede confirmação e que marcações pendentes continuam na fila local após recarregar.
- [ ] Abra `/room/CODIGO` sem conexão; confirme o aviso de sala desatualizada, sem exibir a rodada como se estivesse sincronizada.
- [ ] Inspecione o Cache Storage e confirme que respostas do Supabase, requisições com Authorization e URLs assinadas não foram armazenadas.

Medição local do build: antes, o bundle inicial único tinha 615,59 kB minificado (184,18 kB gzip). Depois, a soma dos imports estáticos da primeira tela é 440,33 kB (127,77 kB gzip); o maior chunk é `supabase-vendor`, com 232,82 kB. Os chunks lazy são carregados sob demanda e não entram nessa soma. A soma gzip é a estimativa dos arquivos do build; confirme o tráfego efetivo no DevTools em cada aparelho.

## Segurança e observabilidade

- [ ] Repita `supabase/tests/rls_checks.sql` somente com contas de teste e depois de autorização explícita para o ambiente escolhido.
- [ ] Confirme que erros sem dados sensíveis chegam ao Sentry quando `VITE_SENTRY_DSN` está configurado.
- [ ] Inspecione o evento de teste e confirme que Authorization, apikey, tokens e URLs assinadas não aparecem.
- [ ] Busque `dist/` por `SUPABASE_SERVICE_ROLE_KEY` e `service_role`; o host do frontend recebe somente a anon/publishable key.
