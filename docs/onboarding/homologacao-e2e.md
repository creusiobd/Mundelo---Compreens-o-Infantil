# Caminho vigente para E2E homologável

Checkpoint: 30/11/2026. Issues #86, #87 e #88; épico #83. Este documento orienta o próximo incremento e sucede fotografias antigas de planejamento somente quanto à fila de execução. Sprints históricas e gates de dados reais permanecem preservados.

## Estado após PR #108

PR #108 aprovada e incorporada em `ae04d5e5baccd02d785615daa87638746f706ab0`, com nove gates SUCCESS no head `67fc2190911f72cfb475a45ed75e969fb22c7c71`. Creusio autorizou criar site e caixa de testes em 01/12. A próxima entrega prepara o perfil HTTPS, migração fechada por padrão e implantação Render/Mailtrap Sandbox. [Roteiro de ativação](https-staging-v1.md). Execução externa e protocolo humano não são presumidos pelo CI.

## Estado após PR #107

#86/#87 aprovadas e encerradas; PR #107 incorporada em `bb9500026925bc17d9799b5035260d2724b2cdf9`, head testado `dc01e793f237c86e1d84c5f7aa45e468c8b768f3`, sete gates SUCCESS. A frente #88 prepara build local servido e callback automático. Protocolo e limites: [build-local-homologacao-v1.md](build-local-homologacao-v1.md). Não declarar HTTPS ou avaliação humana a partir desses gates.

## Resultado esperado

Uma pessoa testadora completa cadastro adulto, confirmação, login, aceites, chegada ao espaço familiar vazio ou informação profissional, recuperação e encerramento. Identidade autenticada não concede acesso infantil nem valida credencial profissional. Primeiro aceite usa identidades sintéticas e ambiente isolado; hospedagem HTTPS é etapa posterior à integração publicável.

## Fila única

| Ordem | Entrega | Evidência para avançar |
|---|---|---|
| 1 | Corrigir recuperação PKCE e fechar regressão do SDK | Teste contra SDK instalado e três jornadas do laboratório aprovados no SHA da proposta |
| 2 | Conciliar #86/#87 contra critérios e completar testes negativos | Matriz de aceites explícita; sem fechar issues por apenas incorporar incrementos |
| 3 | Preparar entrada publicável, callback e configuração de homologação | Build servido e testado; sem importar entrada de testes ou habilitar DEV em hospedagem |
| 4 | Preparar Supabase isolado e Render Static Site | Migrations/RLS revisadas, redirects exatos, envio de e-mail e acesso de testadores definidos |
| 5 | Executar #88 na URL HTTPS | Relatório por cenário, acessibilidade humana, erros, isolamento e decisão delimitada |

O adaptador admite o laboratório DEV e o build de produção explicitamente compilado no modo onb-local, ambos com origens loopback exatas. O build comum não inclui a entrada autenticada. A passagem a HTTPS exige revisar essa fronteira, não remover sua restrição incidentalmente. Render/Supabase hospedados não foram alterados por este checkpoint.

## Gates verificáveis

- `MUNDELO Quality Gates`: domínio, TypeScript, build, navegador e acessibilidade.
- `ONB-004 React SDK Lab`: teste de storage usando o SDK travado no lockfile e E2E com Auth/SQL/Mailpit locais. Executa em todas as PRs para main e nos pushes da main, inclusive quando a alteração não toca os antigos filtros de caminhos.
- Não promover um SHA com qualquer gate relevante falhando. A configuração de checks obrigatórios no GitHub não foi alterada por esta entrega; a regra precisa ser conferida na configuração administrativa antes de depender de bloqueio automático de merge/deploy.
- E2E local não equivale a teste do build publicado nem a homologação HTTPS. Testes automáticos não substituem leitores de tela reais.

## Correção de recuperação

Problema: a continuidade implementada na PR #105 validava `/PASSWORD_RECOVERY`; `@supabase/auth-js` incluído no SDK travado grava `/recovery`. O storage rejeitava o verifier antes da requisição de recuperação, levando a interface ao estado não confirmado.

Controle negativo: o novo teste chama `resetPasswordForEmail` do SDK real com transporte interceptado e falha no código anterior com `Invalid verifier`. Após a correção verifica requisição S256, recuperação retomável, persistência exclusiva do contexto/verifier e ausência de sessão após recriação do storage. O transporte interceptado não comprova servidor; essa prova pertence ao E2E Supabase real no CI.

O teste de navegador passa a conferir também a remoção do registro transitório após o callback de recuperação. Tokens continuam voláteis; verifier tem TTL de cinco minutos e não é cofre seguro. Copiar aba, XSS, concorrência e revogação ainda exigem seus testes/pareceres. Nenhum relaxamento de validação de origem, e-mail ou permissão.

## Higiene de branches

- Uma branch ativa para a #88: `codex/onb-88-homologacao`. As branches incorporadas das #106/#107 ficam elegíveis a encerramento após revalidar seus heads; sem branches de backup.
- Manter uma única PR ativa para a frente de onboarding; a PR #5 de investigação assistiva é preservada enquanto houver evidência pendente.
- Limpeza de referências antigas somente com prova de incorporação e SHA atual idêntico ao head da PR incorporada. Preferir deleção com lease por SHA quando a ferramenta permitir. Na interface, revalidar o head imediatamente antes e registrar ausência de garantia atômica; mudança concorrente exige nova análise.
- Inventário de recuperação: [branch-cleanup-2026-11-30.json](../gestao/branch-cleanup-2026-11-30.json). Nome, SHA e PR permitem recuperar referências; não criar branches de backup para cada branch removida.
- Seis referências sem prova suficiente permanecem para revisão, inclusive a da PR aberta. Não descartar commits posteriores a PRs já incorporadas.
- Após incorporação desta entrega, encerrar a branch de trabalho conforme a mesma regra. Próximo incremento tem uma única branch ativa; sem branch por pequeno ajuste de teste.

## Limites de prontidão

Cadastro infantil real, dados clínicos e compartilhamento real continuam indisponíveis. #27, #29 e #35 não são concluídas por esta entrega. Antes de contas adultas reais, avaliar privacidade e operação correspondentes. #88 permanece dependente de testes na URL final.
