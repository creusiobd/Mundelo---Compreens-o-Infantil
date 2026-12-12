# Revisão da experiência de acesso — 11/12/2026

Problema reportado: clicar em cadastrar na entrada de homologação levava ao estado não confirmado, com mensagem de sessão expirada e apenas a ação de encerrar sessão.

## Diagnóstico e limites

- A tela executava signup diretamente, inclusive com senha vazia, sem uma etapa de cadastro/validação.
- O adaptador descartava a categoria dos erros; a interface apresentava toda falha como sessão expirada ou operação indisponível.
- O controlador também usava o encerramento autenticado para sair de erros anteriores ao login, sem distinguir ausência de sessão de incerteza sobre revogação.
- O projeto hospedado estava INACTIVE em 11/12. A retomada foi solicitada e ACTIVE_HEALTHY foi reconferido. Inspeção de issues de segurança/performance/saúde sem ocorrências de nível warning retornadas.
- Consulta somente de leitura confirmou três identidades sintéticas, zero habilitadas. A configuração de ativação de Auth/SMTP permanece uma dependência operacional. Não habilitar a lista nem alterar concessões para mascarar falha de experiência.

## Comportamento proposto

| Contexto | Resposta |
|---|---|
| Criar conta na entrada | Abre formulário próprio; nenhuma requisição Auth |
| Senha vazia/curta ou confirmação divergente | Erro junto ao campo e foco no formulário; sem requisição |
| Recuperar senha | Formulário próprio, sem pedir senha; confirmação neutra |
| Credenciais inválidas ou e-mail pendente | Mensagem específica e formulário disponível para correção |
| Serviço indisponível / limite de tentativas | Explicação simples, sem atribuir expiração; tentativa posterior disponível |
| Falha de cadastro antes da autenticação | Limpa senha/verifier transitório e permite voltar/retentar; não exige logout |
| Callback inválido/sem contexto | Remove código da URL; explica necessidade de novo pedido; não autentica |
| Sessão efetivamente expirada | Fecha conteúdo protegido e exige saída segura antes de novo acesso |
| Falha de revogação/saída autenticada | Continua bloqueado; não declara saída concluída |

A marca e a linguagem substituem o painel técnico na experiência. Ambiente de testes e limitação a contas fictícias continuam explícitos. Dados infantis permanecem bloqueados. Os erros do provedor não exibem mensagens brutas, senhas, tokens ou URLs de callback.

## Evidências

- Testes locais de domínio/TypeScript/build e auditoria do artefato executados; 230 PASS/10 TODO na primeira regressão completa desta correção. TODO não representa aceite.
- Nova matriz de navegador cobre navegação, validação, erros de provedor, indisponibilidade nas três jornadas, limite de e-mail, retry, callback, submissão única e teclado/reflow/axe em 320/768/1440.
- Jornadas existentes com Auth real local foram ajustadas para a navegação de cadastro/recuperação e preservam confirmação, recuperação, aceites, revogação e expiração.
- Chromium local indisponível e download negado pelo ambiente. O navegador e o Auth descartável devem ser executados pelo CI no SHA da proposta. Não presumir PASS antes de conferir os logs.
- Não houve habilitação da allowlist, alteração de SMTP/hook, deploy Render ou homologação humana por este registro.

O próximo aceite exige distinguir: correção de código aprovada, publicação do SHA e operação real do ambiente. #88 permanece aberta até a prova hospedada e o protocolo humano.
