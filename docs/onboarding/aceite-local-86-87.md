# Aceite local de ONB-003/004 — #86/#87

30/11/2026. Base: `caa70fd191a774499e658e22eda38c5e21b4364b`, PR #106 incorporada. Uma única frente para completar a evidência das duas issues. Este relatório é candidato a aceite, condicionado aos resultados do CI deste commit e à revisão/incorporação da PR. Não fecha automaticamente as issues.

## #86 — UI demonstrativa
| Critério | Implementação e prova |
|---|---|
| Entrada e jornada sem dados infantis | AdultOnboardingScreen e adult-onboarding.spec: familiar/profissional e espaço vazio |
| Finalidade, privacidade e minimização | Aviso sintético, dados fictícios fixos, aceites separados, formulário sem envio; formulários testados em adult-onboarding-forms.spec |
| Loading, falha, cancelar, voltar, expiração, pendência, vazio e bloqueio | Cenários existentes e novos testes de cancelamento durante loading (sem transição tardia) e link expirado com retorno por teclado |
| Demonstração preservada/cadastro infantil real indisponível | Teste de retorno ao protótipo; fluxo adulto não habilita rota de cadastro infantil real |
| Teclado, foco, 320–1440px, axe e E2E | Casos parametrizados em 320/768/1440, foco entre etapas, erro e cancelamento; gate geral |
A prova é UI sintética, separada de autenticação real. Leitor de tela humano, revisão visual de produto e testes HTTPS pertencem à homologação #88; não declarar WCAG integral apenas por axe. Revisão visual/manual antes de aceite final continua pendente.

## #87 — Auth/RLS local
| Critério | Gate e fonte de prova real |
|---|---|
| Ambiente local descartável, CLI pinada, sem remoto | Todos os gates ONB fixam CLI 2.81.3 e endpoints loopback; SDK usa lockfile; fixtures adultas locais e teardown |
| Cadastro, confirmação e login | Local Adult Auth RLS: auth.mjs; Email Confirmation PKCE: email-pkce.mjs; React SDK Lab: journey.spec.ts |
| Recuperação e restrição de sessão | Recovery Session Gate: recovery.mjs; SDK Adapter Gate: sdk-adapter.ts; React SDK Lab: recuperação através de reload e limpeza de storage |
| Expiração/revogação | Session Lifecycle Gate: session.mjs, JWT expirado real, inatividade/prazo absoluto, revogação de aplicação/provedor e negação pós-revogação com o mesmo JWT |
| Retry idempotente e isolamento A/B | auth.mjs: bootstrap concorrente retorna mesmo espaço; A/B negados nos dois sentidos, profissional negado; CRUD REST direto negado nos dois sentidos; espaços A e B continuam íntegros |
| Nenhuma autoridade por papel ou dado infantil | metadata admin não habilita acesso; profissional não recebe espaço/concessão; schemas ONB só adultos e espaço vazio |
| Evidência vinculada ao mesmo SHA | Cinco gates antes filtrados por paths passam a executar em toda PR para main; gate React e geral já acompanham a frente |
O CI será registrado nas issues com SHA, run e resultados; não reutilizar sucesso antigo como se tivesse executado no commit novo.

## Separação dos caminhos
A rota `/#/adult-onboarding-demo` é sintética; `tests/onb-react-lab/index.html` é integração React/SDK com Auth local. Nenhuma delas é, por este relatório, a entrada pública homologada do produto. A conclusão local #86/#87 não fecha #88, não publica build, não libera dados infantis e não altera Supabase hospedado. A entrada publicável/callback/configuração e o E2E do build servido permanecem na fila de homologação.

## Regra de aceite
Só mover #86/#87 para Done após cada critério demonstrado, CI relevante concluído, limitações registradas e aprovação/incorporação. Falha real deve ser corrigida antes de promover o commit; bloqueio não vira PASS. Revisão do próprio executor não equivale a revisão humana independente. #27/#29/#35 e G5 permanecem independentes.
