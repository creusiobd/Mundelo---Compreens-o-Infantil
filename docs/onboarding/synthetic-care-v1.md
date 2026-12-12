# Rede de cuidado em homologação sintética

O acesso adulto deve levar a uma área de cuidado persistente. Esta ampliação conecta a jornada HTTPS a crianças fictícias e vínculos reais entre as três contas de ensaio. Não libera dados reais de crianças nem comprova representação legal ou habilitação profissional.

## Comportamento

- Uma conta familiar cria até três crianças, usando aliases fixos e idade de 0 a 71 meses. O servidor rejeita nomes livres.
- O criador recebe um vínculo de responsável de teste; isso não é verificação jurídica.
- Um responsável convida outra conta autorizada como responsável, cuidador ou profissional. A conta P simula psicologia, fonoaudiologia, terapia, pediatria ou psiquiatria.
- O convidado precisa autenticar, concluir os aceites de ensaio e aceitar o convite. Convites pendentes, cancelados, expirados ou de responsável revogado não concedem acesso.
- Profissional não recebe espaço familiar automaticamente. Seu acesso a uma criança exige vínculo aceito e ativo.
- Apenas responsáveis ativos podem convidar, cancelar e revogar. O último responsável não pode ser removido.
- Cada RPC revalida sessão, confirmação de e-mail, allowlist, aceites e vínculos no servidor. Revogação retira a criança da próxima consulta mesmo com JWT ainda válido; a tela oferece atualização explícita.
- Erro de leitura limpa o conteúdo; erro de mutação exige nova leitura, sem presumir sucesso ou repetir automaticamente uma escrita.

## Arquitetura e limites

As novas tabelas `onb_lab.children`, `child_links` e `care_invites` ficam no schema privado, com RLS e sem acesso direto de anon/authenticated. A API pública é um wrapper SECURITY INVOKER; o helper privilegiado fica no schema privado, com search_path vazio e validação de ator e autorização por ação. Não se usa user_metadata para conceder acesso.

Esta entrega cobre identidade, perfil sintético e rede de cuidado. O diário demonstrativo antigo não é apresentado como persistência remota; registros de observação e perspectivas continuam sendo outra integração a realizar. Escolher uma especialidade não valida credenciais profissionais. Não há compartilhamento externo, e-mail de convite ou cadastro público fora das três identidades fixas.

## Verificação necessária

O gate Staging Readiness aplica a nova migração em Supabase local descartável e testa Auth real, criação, isolamento, convites, aceite, cancelamento, múltiplos responsáveis, preservação do último responsável, revogação com JWT vivo e acesso direto negado. A matriz de navegador testa a área compilada por transporte virtual, incluindo reflow e axe. Esses resultados não substituem o E2E no Render com SMTP Sandbox.

Aplicar a migração hospedada somente após o gate correspondente passar e reconferir o projeto sintético. SMTP, allowlist e teste de e-mail hospedado devem ser verificados separadamente. Registrar o SHA, migração aplicada e cenários observados na #88. Sem evidência de todas as etapas, não emitir GO de homologação.
