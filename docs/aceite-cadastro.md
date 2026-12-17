# Termos e privacidade no cadastro

Contato informado pelo responsável: paduaculture@gmail.com. Identificação pública informada: Pádua.Culture. Nenhum endereço residencial ou documento pessoal foi publicado.

## Revisão e publicação

O código é entregue com os textos como rascunho. `POLITICAS_CADASTRO_PUBLICADAS` fica ausente ou `false`. Enquanto isso, o cadastro e o login existentes continuam disponíveis sem a antiga caixa genérica que não abria documentos e não registrava aceite. Rascunhos não são apresentados como documentos aprovados aos clientes.

O responsável revisa os textos em `/admin/politicas` ou nos arquivos [Termos de Uso](termos-rascunho.md) e [Política de Privacidade](privacidade-rascunho.md). Conferir especialmente identificação comercial aplicável, rotina de atendimento, preparação/entrega, devoluções, prestadores efetivamente utilizados e tratamento de dados. Os textos devem refletir a operação; não são uma certificação de conformidade ou promessa de processo que ainda não exista.

Depois da revisão e de eventuais ajustes, aplicar a migração e ativar a publicação. Nenhuma credencial de pagamento é alterada nesta tarefa.

## Migração obrigatória antes da ativação

Esta alteração cria `aceites_cadastro`, separada dos usuários. Não modifica suas colunas, não apaga dados e não atribui aceite a contas antigas. O Prisma Client gerado conhece a relação nova, mas o cadastro desativado não usa a tabela nova. A tela de clientes e a prévia administrativa tratam tabela ausente sem interromper as consultas existentes.

No projeto atualizado, usando `DATABASE_URL` do banco correto da loja:

```sh
git pull origin main
npx prisma migrate deploy
npx prisma generate
npx prisma migrate status
```

Na Hostinger, somente depois de conferir os textos e aplicar a migração, definir:

```text
POLITICAS_CADASTRO_PUBLICADAS=true
```

Fazer novo deploy/reiniciar o processo com a configuração atualizada. Não usar `db push` como substituto do histórico de migrações. Não executar comandos de reset no banco da loja.

Para apenas conferir a tabela no SQL:

```sql
SHOW TABLES LIKE 'aceites_cadastro';
SELECT usuarioId, aceitoEm, termosVersao, privacidadeVersao
FROM aceites_cadastro
ORDER BY id DESC
LIMIT 10;
```

O cadastro fica temporariamente indisponível se a configuração de publicação for inválida ou se a ativação ocorrer antes da tabela existir. O formulário de login continua disponível. Uma falha ao gravar o aceite não cria um usuário parcial, pois a escrita é aninhada à criação do usuário.

## Fluxo publicado

- `/termos` e `/privacidade` exibem documentos versionados, com o contato informado.
- O cadastro apresenta uma caixa desmarcada: aceite dos Termos de Uso e ciência da Política de Privacidade. Links abrem outra aba para preservar o formulário.
- Não há autorização genérica de marketing, adesão automática a promoções ou banner de cookies criado por esta tarefa.
- Cliente envia booleano e versões. Servidor confere a publicação, aceite estritamente `true` e as versões atuais antes de consultar e-mail/criar conta.
- Versão antiga devolve 409 e exige recarregar/ler os documentos atuais; ausência/falso/texto devolve 400. O navegador sozinho não decide o aceite.
- Data, hashes SHA-256 e snapshots exatos do conteúdo são gerados no servidor. Não se coletam IP ou User-Agent para esse registro. Não se aceita data, hash, conteúdo ou ID de usuário fornecidos pelo cliente.
- Registro atômico, único por usuário, vinculado por chave estrangeira. A resposta de cadastro não inclui hash de senha nem snapshots do aceite.
- Admin → Clientes → Ver cadastro mostra data e versões registradas. Contas antigas mostram ausência de registro, sem fingir concordância retroativa. Login e alterações de conta não criam/renovam aceites.

O hash e a versão mudam se o conteúdo ou a identificação/contato mudarem, mesmo que alguém esqueça de trocar o rótulo base da versão. Snapshots do cadastro anterior são preservados na tabela, sem depender do arquivo atual do repositório. Atualizações contratuais relevantes para usuários já cadastrados exigem processo próprio; este módulo registra somente o cadastro inicial.

## Teste após ativar

1. Abrir cadastro em janela nova. A caixa deve estar desmarcada e os dois documentos devem abrir.
2. Tentar enviar sem marcar: não deve criar conta. Marcar, cadastrar uma conta de teste da própria loja e conferir o registro no detalhe administrativo do cliente.
3. Conferir versão/data e verificar no SQL se desejado. O horário exibido no painel é São Paulo; armazenamento de datas segue o padrão da aplicação.
4. Conferir login de uma conta anterior: deve continuar funcionando, sem inventar um aceite antigo.

Validação de desenvolvimento: testes de serviço/controller/repository com banco/bcrypt simulados, comparação da migração com SQL gerado pelo Prisma sem conexão ao banco e teste do formulário real em navegador com fronteira HTTP simulada. Não há execução da migração no banco da Hostinger nesta tarefa.
