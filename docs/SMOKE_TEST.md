# Smoke test — MVP e V1.5

## Antes de testar

- Confirme que as migrations `20261224000001` a `20261224000006` foram aplicadas no projeto Supabase de teste.
- Habilite Email, Google e Anonymous Sign-Ins; configure Site URL e Redirect URLs com o domínio HTTPS.
- Mantenha canais Realtime privados.
- Use aparelhos físicos Android e iOS, tanto no navegador quanto com o PWA instalado. Inclua um aparelho de 360 px e outro com notch; teste também o host em desktop/TV.
- Registre aparelho, sistema e versão usados em cada execução. Deixe “Passou/falhou” e “Observação” em branco até o teste ser realizado.

## Matriz manual de resiliência e dispositivos — V1.5

| Passo | Resultado esperado | Aparelho | Sistema | Versão | Passou/falhou | Observação |
|---|---|---|---|---|---|---|
| Abrir e jogar com rede 3G ou limitada | A interface continua utilizável; a conexão indica instabilidade e o estado converge após a rede estabilizar. | Android Chrome | Android |  |  |  |
| Com o app aberto, ativar modo avião por 5 s | A sala sinaliza desconexão; ao voltar, o estado atual é recuperado sem duplicar pedras. | Android Chrome | Android |  |  |  |
| Repetir modo avião por 15 s | Marcações offline permanecem visíveis e são reenviadas ao reconectar. | Android Chrome instalado | Android |  |  |  |
| Repetir modo avião por 60 s | A fila continua preservada; não são enviados dados de rodada antiga para a nova. | Aparelho de 360 px | Android |  |  |  |
| Alternar Wi-Fi e dados móveis durante uma rodada | A sala reconecta e atualiza o snapshot; eventos duplicados não repetem a pedra. | Android Chrome | Android |  |  |  |
| Bloquear a tela por 30 s e voltar | O snapshot é atualizado; pedras atrasadas não geram locução antiga. | iPhone físico | iOS |  |  |  |
| Bloquear a tela por 5 min e voltar | O app reconecta e mostra o estado autoritativo da rodada, sem canal duplicado. | iPhone físico instalado | iOS |  |  |  |
| Abrir outro app e retornar ao bingo | O retorno ao primeiro plano dispara um resync único e atualiza a sala. | iPhone com notch | iOS |  |  |  |
| Abrir a partida no Safari e validar os controles na sessão do navegador | A partida funciona sem instalação e o estado se atualiza ao reconectar. | iPhone físico | iOS Safari |  |  |  |
| Abrir a partida pelo ícone do PWA instalado | A partida funciona em modo standalone e conserva marcações após voltar do segundo plano. | iPhone físico instalado | iOS |  |  |  |
| Deixar o sistema encerrar a aba/app em segundo plano e reabrir | O estado é recuperado do servidor e as marcações locais pendentes continuam disponíveis. | Android Chrome instalado | Android |  |  |  |
| Marcar números offline, fechar e reabrir o navegador/PWA | As marcações locais reaparecem e são sincronizadas uma única vez quando online. | Android Chrome e iOS Safari | Android/iOS |  |  |  |
| Reivindicar BINGO e interromper a resposta de rede | A tentativa pode ser repetida com a mesma chave idempotente; não duplica prêmio ou estatística. | Navegador em aparelho físico | Android/iOS |  |  |  |
| Host perde a rede durante sorteio automático | O sorteio segue sendo autoritativo no servidor; ao voltar, o host recebe snapshot atualizado. Não se espera pausa automática do host. | Host em desktop | Desktop |  |  |  |
| Receber aviso de atualização PWA durante uma rodada | A atualização aguarda confirmação; ao aceitar, a confirmação de saída é exibida e a fila local permanece. | Android Chrome instalado | Android |  |  |  |
| Ativar a chave física de silêncio do iOS | O estado visual continua correto; áudio/voz não bloqueia a partida. | iPhone físico | iOS |  |  |  |
| Usar aparelho sem voz pt-BR instalada | A pedra aparece normalmente e o fallback de áudio/visual funciona sem erro bloqueante. | iPhone ou Android físico | iOS/Android |  |  |  |
| Ler o QR Code do convite com outro aparelho | O link abre a sala correta e o convidado consegue entrar. | Aparelho secundário | Android/iOS |  |  |  |
| Verificar layout em tela de 360 px e em aparelho com notch | Não há rolagem horizontal; conteúdo e alvos de toque respeitam áreas seguras. | Aparelho de 360 px / notch | Android/iOS |  |  |  |
| Exibir o painel de host em desktop/TV | Código, pedras e controles permanecem legíveis à distância. | Desktop/TV | Desktop |  |  |  |
| Partida final: convite, entrada de 4 pessoas, rodada e encerramento | Quatro participantes veem o mesmo estado; a rodada encerra corretamente e todos recebem o resultado. | Host desktop + 3 aparelhos | Misto |  |  |  |

**Importante:** DevTools não reproduz o comportamento real de suspensão do iOS. Não aprove bloqueio de tela, retorno de segundo plano ou encerramento da aba sem testar no aparelho físico correspondente.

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

Os resultados da matriz manual acima devem ser preenchidos pelos testadores em aparelhos físicos. Os casos de conectividade, ciclo de vida do app, chave de silêncio do iOS, disponibilidade da voz pt-BR e leitura de QR não são aprovados por testes automatizados nem por DevTools.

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
