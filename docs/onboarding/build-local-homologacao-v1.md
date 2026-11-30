# ONB-005 — build servido para homologação local

Escopo inicial da #88, após aceite das #86/#87 na PR #107. Não encerra a homologação.

## Artefato e execução
- `npm run build`: demonstração atual; não inclui a entrada autenticada `adult/`.
- `VITE_ONB_LAB_PUBLIC_KEY=<chave pública local> npm run build:onb-local`: gera `dist-onb-local/`, com a demonstração e `/adult/index.html`, callback `/adult/callback.html`.
- Servir apenas em `http://127.0.0.1:3000`, usando `vite preview --outDir dist-onb-local --host 127.0.0.1 --port 3000 --strictPort`.
- API fixa `http://127.0.0.1:54321`; Mailpit local `54324`; CLI 2.81.3 e SDK do lockfile. Configuração reproduzível no workflow ONB-005 Built Journey Gate. Banco descartável, fixture adulta session-schema.sql, cleanup por project_id exclusivo.
- Auth local: Site URL `http://127.0.0.1:3000/adult/index.html`; único redirect `http://127.0.0.1:3000/adult/callback.html`; confirmação de e-mail obrigatória. Sem wildcard.
- O modo `onb-local` é compilação de produção, não servidor DEV. Origem diferente, chave ausente/privilegiada e endpoint externo não habilitam acesso. Chave privilegiada é recusada antes de gerar assets. Nenhum SDK importado pela entrada antiga da demonstração.
- Não publicar este artefato como homologação HTTPS: a restrição de origem o desabilita fora do loopback. A configuração hospedada será uma entrega explícita com endpoint, callback e gates próprios.

## Continuidade e minimização
Um componente em src/screens é compartilhado entre laboratório e entrada compilada. O build não importa tests/. Retornos automáticos usam a mesma aba e exigem contexto/verifier PKCE transitório com TTL de cinco minutos. O código de callback sai da URL antes da inicialização do adaptador; detectSessionInUrl=false; validação exata antes da troca; confirmação exige login explícito e recuperação exige redefinição + novo login. Tokens seguem voláteis; sessão não é restaurada de storage. Outra aba sem verifier não recebe autorização. No-referrer e CSP limitam o documento; não substituem controle de servidor.

Somente três identidades fixas example.invalid e duas senhas sintéticas. Não há formulário para dados infantis, compartilhamento ou autoridade profissional. Nenhuma telemetria, evento de analytics ou contagem persistida de pessoas.

## Matriz de prova e classificação
O workflow registra o SHA e PASS/FAIL/BLOCKED/NOT_EXECUTED em artifacts/onb-built-summary.json. Resultado efetivo exige conferir run/PR da #88; esta matriz descreve o protocolo, não antecipa PASS.

| Prova | Execução |
|---|---|
| Build comum sem entrada Auth; build local compilado, sem /src, /tests ou HMR | verify-onb-build.mjs |
| Recusa de material privilegiado antes da compilação; varredura de bundle | configuração Vite + audit de assets |
| Familiar: cadastro, confirmação automática, novo login, aceites obrigatórios, espaço vazio, revalidação e saída | Playwright contra vite preview |
| Profissional: informação sem espaço, recuperação após reload, novo login e expiração no cliente | Playwright contra vite preview |
| Retomada de confirmação; recusa de aceites; abandono de recuperação | cenários sintéticos roteirizados, sem inferir taxa real de produto |
| Callback sem contexto, origem diferente, configuração ausente | bloqueio sem requisição Auth |
| Teclado/foco, reflow 320/768/1440 e axe | navegador do build |
| Isolamento A/B, HTTP/DB, JWT realmente expirado e revogações | gates ONB-004 do mesmo SHA, não substituir por relógio do cliente |
| HTTPS final, leitor de tela humano e revisão visual humana | NOT_EXECUTED nesta etapa; protocolo abaixo |

Falhas corrigidas exigem reexecução no SHA final. Reportar skips/TODO existentes separadamente. Artefato de CI contém só classificação e metadados, sem e-mails, URLs de retorno, tokens, logs de servidor ou traces.

## Protocolo humano e ambiente seguinte
Depois do build local aprovado: definir projeto Supabase exclusivamente de homologação, migrations/RLS revisadas, domínio HTTPS e redirects exatos, envio de e-mail sintético e acesso de testadores. Render/Supabase hospedados não são alterados por esta etapa.

Executar familiar/profissional, erros, recuperação, abandono/retomada, perda de sessão e negações no URL final. Registrar por cenário: SHA/URL/ambiente, data, navegador/SO, leitor de tela e versão, passos, esperado, observado, resultado e responsável. Avaliar títulos/anúncios/foco, Tab/Shift+Tab/Enter/Escape, erros, conteúdo e controles a 320–1440px/zoom, leitura assistiva e contraste. Não preencher observações humanas a partir de axe.

Decisão atual: candidato a revisão do build local; homologação final pendente. Dados infantis reais NO-GO; #27/#29/#35/G5 independentes. A aprovação de incrementos locais não fecha #88 sem relatório e decisão delimitada.
