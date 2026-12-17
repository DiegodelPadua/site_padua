# Termos e privacidade no cadastro

Identificação e contato informados pelo responsável: Pádua.Culture e paduaculture@gmail.com. Os dois textos foram revisados no painel e aprovados pelo responsável. Nenhum endereço residencial ou documento pessoal foi publicado.

[Termos de Uso](termos-de-uso.md) · [Política de Privacidade](politica-de-privacidade.md)

## Ativação pelo deploy

Não é mais necessário abrir VSCode, copiar credenciais ou configurar uma variável manualmente para esta ativação. A aprovação fica em `src/config/publicacaoPoliticas.ts`; a variável antiga `POLITICAS_CADASTRO_PUBLICADAS` deixou de controlar esta publicação. Os textos, seus hashes e suas versões não foram alterados na ativação.

O `prebuild` e o `prestart` executam `scripts/preparar-politicas.cjs` usando a `DATABASE_URL` já configurada na hospedagem. O carregador oficial do Next respeita também os arquivos de ambiente de produção existentes. A URL e as credenciais não são impressas no log nem adicionadas ao GitHub.

1. Confere o conteúdo da migração aprovada por checksum fixo (normalizando LF/CRLF).
2. Lê `_prisma_migrations`. Só permite executar `20261217_aceite_cadastro` quando todas as outras migrações do projeto estão concluídas.
3. Se houver migração incompleta, outra migração pendente ou divergência do checksum alvo, interrompe a etapa sem executar migrações ou resolver histórico automaticamente.
4. Executa o Prisma `migrate deploy` da própria instalação, com a configuração privada da hospedagem. Neste ponto o único arquivo pendente permitido é o da tabela de aceite.
5. Confere o registro de conclusão e todas as colunas de `aceites_cadastro` com uma consulta `LIMIT 0`, sem ler dados de clientes. Só então permite continuar build/inicialização.
6. Nos próximos builds/reinícios, apenas confere o histórico e as colunas, sem reaplicar a migração.

O GitHub Actions nunca acessa o banco, mesmo se alguém configurar uma URL nesse ambiente. Um build sem `DATABASE_URL` ou sem rede para consultar o banco continua possível; a preparação será exigida na inicialização. O adiamento só ocorre antes de tentar qualquer migração. Pendência histórica conhecida ou falha após iniciar a migração interrompem a etapa. Na hospedagem, a inicialização falha se a conexão não estiver disponível. Esse comportamento evita iniciar uma versão nova com a tabela obrigatória ausente.

Em caso de falha, verificar as linhas `[POLITICAS_DEPLOY]` nos logs da implantação. O script não faz reset, `db push`, baseline presumida, correção de migração com falha ou alteração de registros existentes. Uma pendência histórica inesperada exige diagnóstico específico; ela não é resolvida automaticamente. Novas migrações futuras precisam de revisão da etapa de deploy, que está limitada à migração aprovada desta funcionalidade.

## Tabela e comportamento

`aceites_cadastro` é uma tabela nova, separada dos usuários. A migração não modifica suas colunas, não apaga dados e não atribui aceite a contas antigas. O cadastro registra usuário e aceite na mesma criação aninhada do Prisma; se a escrita do aceite falhar, o usuário não é criado parcialmente.

- `/termos` e `/privacidade` apresentam os documentos aprovados. Os links também ficam no rodapé.
- A caixa do cadastro começa desmarcada e contém aceite dos Termos de Uso e ciência da Política de Privacidade. Links abrem outra aba para preservar os campos preenchidos.
- Não há autorização genérica de marketing, adesão automática a promoções ou novo banner de rastreamento.
- Cliente envia booleano e versões. Servidor exige `true` e as versões atuais antes de consultar e-mail/criar conta. Versão antiga retorna 409; aceite ausente/falso/texto retorna 400.
- Data, hashes SHA-256 e snapshots integrais são definidos pelo servidor, sem confiar em data, hash, conteúdo ou ID de usuário do navegador. IP e User-Agent não são coletados para esse registro.
- Admin → Clientes → Ver cadastro mostra data e versões. Contas anteriores continuam sem registro, sem aceite retroativo; login e edição de dados não criam/renovam aceites.
- Resposta do cadastro não inclui hash de senha nem snapshots do aceite.

A versão muda quando o conteúdo ou a identificação/contato mudam. Os snapshots anteriores permanecem preservados no banco. Atualizações contratuais relevantes para usuários já cadastrados exigem processo próprio; este módulo registra somente o cadastro inicial.

## Conferência após a implantação

1. Abrir `/termos`, `/privacidade` e Criar conta em janela nova.
2. Conferir links, caixa desmarcada e bloqueio do envio sem aceite.
3. Cadastrar uma conta da própria loja e conferir data/versões em Admin → Clientes → Ver cadastro.
4. Conferir login de conta anterior, sem inventar registro antigo.

Se necessário, o responsável pode conferir no SQL da hospedagem:

```sql
SHOW TABLES LIKE 'aceites_cadastro';
SELECT usuarioId, aceitoEm, termosVersao, privacidadeVersao
FROM aceites_cadastro
ORDER BY id DESC
LIMIT 10;
```

## Validação

Testes usam fronteiras de banco/ferramenta simuladas para provar a limitação da migração, bloqueio de histórico inesperado, idempotência e validação após execução. Testes do cadastro cobrem aceite, versões, conteúdo/data do servidor e autorização. A validação local não acessa o banco da Hostinger; a execução real depende dos hooks da implantação com a conexão já existente no site. A conclusão deve ser conferida no log e no cadastro publicado, sem afirmar sucesso apenas por integrar o código.
