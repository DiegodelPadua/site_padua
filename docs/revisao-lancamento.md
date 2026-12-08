# Revisão para lançamento — 08/12/2026

Base examinada: `fcb0f6257ae4df60e2d63a79494ffbf7e16fc642`, da `main` no GitHub.
A revisão usa o repositório publicado; arquivos que existam apenas no computador do responsável não estão incluídos nessa base.

## Resultado e prioridade

O caminho para a primeira venda é concluir a configuração de produção e validar uma compra controlada com envio manual. Etiquetas automáticas, relatórios e um módulo separado de clientes podem ficar para depois.

| Prioridade | Problema encontrado | Alteração / situação |
| --- | --- | --- |
| Alta | Criação, conciliação e reembolso limitados exclusivamente a teste no código do GitHub | Configuração central por ambiente, autenticação da conta recebedora e ID esperado em produção; nenhuma credencial foi alterada nesta revisão |
| Alta | Devoluções/contestações aninhadas em `transactions` não entravam na detecção geral de ajustes | Parser corrigido; alerta financeiro idempotente bloqueia o atendimento para revisão, sem movimentar dinheiro/estoque |
| Alta | Rotas fixas de três produtos substituíam o catálogo oficial e adicionavam itens sem variante real | Rotas demonstrativas removidas; os mesmos endereços passam a usar `/produto/[slug]`, com produto publicado, variante e preço do banco |
| Alta | Publicação permitia produto sem peso ou embalagem configurada, que falharia no frete | Validação incluída na publicação; produtos já publicados ainda devem ser conferidos |
| Alta | Bibliotecas com alertas de segurança, incluindo Next | Next/ESLint Next 16.5.1, Prisma/client/adapter 7.10.1 e atualizações transitivas compatíveis no lockfile; alertas restantes descritos abaixo |
| Média | Cadastro de produtos/categorias e edição de conta/senha comparavam Origin com a URL interna do proxy | Validação dos domínios públicos autorizados; localhost restrito ao desenvolvimento |
| Média | Cadastro/login aceitavam tipos inadequados e leitura de JSON sem limite; alguns erros viravam HTTP 500 | Leitura limitada durante streaming, validação de tipos/formato/tamanho e erros HTTP apropriados; limite também aplicado a pedidos e cotação |
| Média | Senhas novas acima do limite de bytes do bcrypt podiam ser truncadas | Novos cadastros/alterações de senha respeitam 72 bytes; senhas existentes continuam podendo autenticar |
| Média | Respostas de autenticação sem política explícita de cache privado | `Cache-Control: private, no-store` e `Vary: Cookie` |
| Média | Falha de acesso ao localStorage podia derrubar a sacola | Leitura/exclusão/escrita protegidas; sacola continua em memória |
| Média | Pedidos concorrentes com várias variantes podiam bloquear linhas em ordens diferentes | Reserva de variantes ordenada por ID, mantendo transação e atualização condicional de saldo |
| Média | Workflow `deploy.yml` vazio gerava falha de GitHub Actions | Arquivo vazio removido; CI de validação adicionada, sem substituir a implantação automática da Hostinger |
| Baixa | Idioma e metadados do template, página 404 genérica | `pt-BR`, título/descrição da loja e 404 com retorno à loja |

## Áreas verificadas

O inventário da base possui 120 arquivos TypeScript/TSX e 37 rotas de API. A revisão foi orientada aos fluxos e às fronteiras de segurança:

| Área | Pontos conferidos |
| --- | --- |
| Sessão e autorização | JWT assinado/expirado, versão de sessão no banco, perfil ADMIN atualizado, cookie HttpOnly/Secure/SameSite, propriedade do pedido/endereço |
| Catálogo | Publicação/categoria ativa, imagens, preço, peso, variantes, estoque e rotas que escondiam o produto real |
| Checkout e frete | Dados oficiais no servidor, cotação refeita pelo servidor, chave/hash de idempotência, preservação da tentativa após falha de rede |
| Estoque | Reserva condicional, transação conjunta, histórico de saldo, confirmação sem nova baixa e reposição separada do reembolso |
| Pagamento | Conta recebedora, ambiente, referência externa, valor total/pago, uma transação acreditada, método, URL de checkout e assinatura do webhook |
| Cancelamento/reembolso | Solicitação separada da devolução, análise administrativa, tentativa persistida antes do POST, consulta em resultado incerto e ausência de reenvio automático |
| Entrega | Pedido/pagamento/reserva coerentes, bloqueios por cancelamento/reembolso, transições permitidas, datas/rastreamento e repetição idempotente |
| Arquivos | Admin/origem no upload, tipos/tamanho/assinatura de imagem, nomes UUID, leitura restrita ao diretório e armazenamento persistente configurável |
| Operação | Scripts, build, lockfile, migrations existentes, diagnóstico de configuração e CI sem segredos de produção |

## Validação

- `npm test`: 29 testes aprovados, executando serviços/rotas reais com fronteiras HTTP, banco e sessão simuladas.
- `npm run typecheck`: aprovado, incluindo geração dos tipos de rota.
- `npm run build`: aprovado com Next 16.5.1 e Prisma 7.10.1.
- Chromium headless em desktop (1440 × 1000) e celular (390 × 844): home, login e checkout de visitante sem erro JavaScript; idioma/título corretos; armazenamento bloqueado; página 404 e bloqueio de endpoints privados/origem externa.
- No teste de navegador, catálogo e sessão foram simulados. Não é validação do estoque real, da sessão na Hostinger ou de um checkout autenticado completo.
- Nenhuma conexão com banco de produção, cobrança, reembolso, alteração de credenciais ou publicação na `main` foi realizada.
- O ambiente local de validação usa Node 24; a CI criada usa Node 22 para acompanhar a versão da hospedagem. Conferir o resultado remoto antes da incorporação.

## Pendências técnicas registradas

### Dependência transitiva do Prisma

`npm audit --omit=dev` passou de 11 alertas (2 críticos) para 3 alertas altos e nenhum crítico. Os três registros restantes seguem a mesma cadeia `prisma → @prisma/config → effect`, referente a ReDoS em `Schema.TemplateLiteral`.

O `@prisma/config` 7.10.1 fixa `effect` 3.20.0. O audit sugere voltar o Prisma para 6.12.0, uma mudança de versão principal incompatível com a arquitetura atual; essa alteração não foi aplicada. Nesta aplicação a configuração é usada pelas ferramentas Prisma, sem um endpoint que aceite schemas arbitrários do cliente. Isso delimita a exposição observada, mas não elimina o alerta. Acompanhar correção compatível do fornecedor e reavaliar antes da liberação pública.

### Lint anterior

O lint inicial tinha 11 erros e 20 avisos. Após a revisão, permanecem os mesmos 11 erros de `react-hooks/set-state-in-effect`, além de 15 avisos. Não há supressão global dessa regra. A CI executa o diagnóstico de lint como etapa não bloqueante, explicitamente identificada, enquanto testes, tipos e build são bloqueantes.

Os erros existentes ficam no carregamento/reset de estado de categorias, análise de cancelamento, entrega, reembolso, reposição, checkout, sacola e pedidos do cliente. A refatoração deve usar identidade por chave para formulários e sincronização adequada de estado externo, preservando as travas contra duplo envio. Os avisos incluem uso de imagens sem otimização e itens não utilizados. Não justificam reescrever o fluxo financeiro durante a configuração do lançamento.

### Validações operacionais

- O HTTP 502/503 anteriormente observado no webhook só pode ser considerado resolvido após uma notificação real processada com HTTP 200. Testes locais não comprovam sua resolução na hospedagem.
- O provedor deve confirmar a situação de cobranças antes de liberar reservas com pagamento em andamento. A liberação automática de todas as reservas pelo relógio seria incorreta; manter a conciliação administrativa no início.
- Configurar/avaliar proteção contra abuso no login e na cotação na camada de hospedagem. Não foi adicionado um limitador em memória que pudesse ser confundido com proteção distribuída.
- Conferir políticas de backup e persistência dos uploads na Hostinger; o repositório não comprova essas configurações.

## Pendências do responsável pela loja

O contato público e os textos de frete, trocas/devoluções e privacidade ainda não foram fornecidos/aprovados. Não foram inventados nem publicados.

O procedimento finito para publicar, configurar credenciais, conferir catálogo e concluir a compra controlada está em [lancamento.md](lancamento.md).
