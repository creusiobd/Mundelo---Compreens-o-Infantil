# ONB-005 — preparação e ativação da homologação HTTPS

01/12/2026. A PR #108 foi aprovada e incorporada em ae04d5e5baccd02d785615daa87638746f706ab0. Creusio autorizou criar site e caixa de testes. Esta proposta prepara Render Static Site, Supabase de desenvolvimento qopxjinlcravchuignuk e Mailtrap Email Sandbox; criar recursos não equivale a homologar a jornada.

## Escopo e prova disponível
A inspeção por conector em 01/12 confirmou o projeto ACTIVE_HEALTHY e nenhuma tabela retornada em public/onb_lab. Isso não inventaria todos os schemas, Auth, cópias ou logs. Nenhuma mudança hospedada foi aplicada para essa inspeção.

O build onb-staging contém apenas adult/index.html e adult/callback.html, CSP com a API HTTPS do projeto fixado e onb-release.json com SHA/origens/callback, sem chave. Origem de página exata, modo explícito, compilação de produção e chave pública válida são obrigatórios. Render fornece a URL real e o SHA ao build; não se adivinha o subdomínio. [Variáveis Render](https://render.com/docs/environment-variables).

O laboratório e o build local preservam suas fronteiras. Senhas locais publicadas são recusadas em staging; o operador digita senha exclusiva do ensaio (mínimo 16 caracteres), descartada da UI ao avançar. Tokens permanecem voláteis, verifier transitório limitado a cinco minutos e retorno exige a mesma aba/contexto. Nenhum dado infantil ou credencial profissional é habilitado.

## Recursos propostos
| Recurso | Configuração |
|---|---|
| Site | Render Static Site, proposta mundelo-onb-homologacao, sem substituir serviço existente; blueprint deploy/render.onb-staging.yaml |
| Publicação | Branch aprovada, deploy manual, modo onb-staging, diretório dist-onb-staging, somente chave pública do projeto no frontend |
| Banco/Auth | Projeto de desenvolvimento informado; namespace onb_lab criado somente se ausente; RPCs sintéticos com autorização no servidor |
| E-mail | Mailtrap **Email Sandbox**, não Email Live Sending; SMTP sandbox.smtp.mailtrap.io, porta 587, credenciais apenas no Supabase |
| Identidades | adulto-a@example.invalid, adulto-b@example.invalid, adulto-p@example.invalid; nenhuma pessoa real |

O SMTP de sandbox captura mensagens sem entregá-las a destinatários reais e dispensa domínio de envio verificado. [Mailtrap Sandbox](https://docs.mailtrap.io/email-sandbox/overview).
Na consulta de 01/12, o plano Sandbox Free informa 50 testes/mês, um sandbox e dez mensagens de capacidade; conferir limites/retencão no painel, sem contratar upgrade automaticamente. [Planos Sandbox](https://mailtrap.io/pricing/).
Render oferece Static Sites sem preço de instância, sujeitos às cotas do workspace. [Static Sites](https://render.com/docs/static-sites). Nenhuma contratação paga integra esta proposta.

## Ordem de ativação
1. Conferir PR/CI e SHA aprovado; preservar #27/#29/#35/G5. Não aplicar a fixture destrutiva/descartável de tests/ ao projeto hospedado.
2. Criar a caixa privada Mailtrap Sandbox e reservar um Static Site novo no Render. Conferir nomes existentes antes de aplicar blueprint; não alterar serviço de terceiros por coincidência de nome. Registrar IDs/URL e proprietário. Login, termos e credenciais ficam sob controle do responsável.
3. Antes da migração, reconferir projeto e ausência de namespace/tabelas conflitantes. A migração gerada pela CLI 2.81.3 em deploy/staging/supabase/migrations é transacional, sem DROP/overwrite e começa com as três identidades **desabilitadas**. Esse diretório é separado para não aplicar staging automaticamente nos laboratórios antigos.
4. Aplicar a migração revisada somente ao projeto indicado, conferir RLS/ACL/advisors e registrar versão/SHA. O hook fica em schema não exposto; Auth admin recebe somente leitura da allowlist e execução do hook, não escrita.
5. Em Auth Hooks, registrar Before User Created → pg-functions://postgres/onb_lab/before_user_created. O hook nega identidades fora da lista, convidados/telefone/outros provedores; RPCs também conferem a lista em cada operação, inclusive JWT anterior à desativação. [Hook e disponibilidade Free/Pro](https://supabase.com/docs/guides/auth/auth-hooks).
6. Configurar custom SMTP **sandbox**, confirmação obrigatória, senha mínima 16, Site URL <origem>/adult/index.html e um único redirect <origem>/adult/callback.html. Sem wildcard. Verificar sender de ensaio e captura em caixa privada antes de liberar testes. Username/password SMTP não entram no Git, VITE_*, Render ou comentários.
7. Publicar o SHA aprovado com a chave pública do projeto. Render injeta RENDER_EXTERNAL_URL/RENDER_GIT_COMMIT; para build externo declarar VITE_ONB_STAGING_ORIGIN/ONB_BUILD_SHA. Bloquear origem vazia/HTTP, segredo em lugar de chave pública e SHA ausente.
8. Só depois de hook/SMTP/redirects conferidos, ativar a lista: UPDATE onb_lab.allowed_identities SET enabled=true; registrar data/autor/escopo. O hook é bloqueante por padrão e cada RPC continua autorizado no servidor.
9. Executar npm run probe:onb-staging -- <URL> <SHA>. O probe faz GETs públicos com validação TLS normal, confere release/headers/callback, sem credenciais, cadastro ou envio de e-mail. Não substitui o E2E.
10. Executar familiar/profissional/isolamento/recuperação/expiração/revogação, abandono/retomada e protocolo humano na URL final. Registrar observado, resultado, navegador/SO, leitor de tela/versão, data, responsável e vínculos de evidência.

## CI e limites
ONB-005 Staging Readiness usa provedor/SQL/Mailpit **locais descartáveis** para testar hook, confirmação, PKCE, autorização, isolamento e desativação. O build usa chave pública fictícia e domínio de fixture. O navegador recebe assets por transporte virtual para testar UI de staging/origem/contexto e senha em branco; isso **não testa certificado TLS ou implantação Render**.

O relatório sanitizado separa PASS/FAIL/BLOCKED/NOT_EXECUTED por fase e mantém deploy, SMTP, HTTPS e leitor de tela reais como NOT_EXECUTED até observados. Os nove gates anteriores continuam obrigatórios para esta frente. Não contar skips/TODO como comprovação ONB.

## Interrupção e limpeza
Para interromper efeitos, desativar a allowlist; um JWT ainda vivo deixa de passar nos RPCs. Suspender novos deploys e registrar a causa. Não apagar o namespace como rollback automático. Mensagens/contas fictícias e cópias seguem limpeza documentada pelo responsável; retenção do fornecedor não é presumida resolvida pela #29.

Decisão: preparação sintética, sem GO final, dados infantis reais NO-GO. #88 só termina com relatório na URL final e parecer delimitado; aprovação de código não é teste humano independente.
