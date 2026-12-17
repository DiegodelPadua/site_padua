# Gestão administrativa

As áreas do painel usam os cadastros existentes. Não há alteração do schema, migração ou limpeza de históricos. Todas as novas consultas exigem administrador atualizado no banco; páginas são dinâmicas, não indexáveis, e exportações usam `private, no-store`. Nenhuma nova tela chama o Mercado Pago, compra etiquetas, emite reembolsos ou altera credenciais.

## Clientes

`/admin/clientes`: busca por nome/sobrenome, e-mail ou telefone, com 20 cadastros por página. Somente perfil CLIENTE. O detalhe mostra contatos, até 10 endereços e histórico de pedidos paginado. Senha/hash, sessão e tokens não são selecionados. Este módulo é de consulta; o cliente mantém seu cadastro pelos fluxos existentes, sem criação de senha ou alteração de perfil pelo administrador.

## Estoque

`/admin/estoque`: variantes por produto, cor, tamanho e SKU; filtros de saldo zero, saldo baixo (1–3 unidades) e indisponibilidade por produto, variante ou categoria inativos. O saldo mostrado já é o disponível após reservas. Não é uma contagem física somada a pedidos vendidos/reservados. O total de unidades considera todo o filtro, não só a página.

Cada variante tem histórico paginado de movimentações, saldo anterior/posterior e pedido/motivo. “Editar variante” abre o gerenciamento existente de tamanho/cor/quantidade. Nenhuma nova mutação de estoque foi criada. Os fluxos existentes mantêm a atualização condicional e o histórico das alterações.

## Relatórios e faturamento

`/admin/relatorios` e `/admin/faturamento`: mesmo período e escopo, com CSV de produtos ou lançamentos. Padrão: início do mês atual até hoje, horário de São Paulo (UTC−03, datas desde 2020). Data final é inclusiva. Limite de 366 dias e 5.000 cobranças candidatas; ao superar o limite, solicitar período menor, sem truncar totais. A tabela financeira mostra 50 lançamentos e o CSV inclui todos. A lista de produtos mostra os primeiros 50 e todos no CSV.

### Critérios financeiros

- Recebimento: exatamente um comprovante APROVACAO_MP com status CONFIRMADO ou REVISAO_MANUAL e valor igual ao pagamento. Data: criação do comprovante local (quando a loja registrou a confirmação), não data fiscal nem liquidação bancária. Inclui frete. Pedido aguardando pagamento/recusado sozinho não é receita.
- Reembolso: registro ReembolsoCancelamento CONFIRMADO, integral e com confirmadoEm válido. Entra pela data da confirmação, mesmo quando a compra foi recebida em mês anterior. Solicitar/aprovar cancelamento ou ter CONSULTA_NECESSARIA não reduz o saldo.
- Recebimentos menos reembolsos: diferença dos movimentos no período. Pode ser negativa. Não desconta tarifas, custos ou impostos; não representa lucro, nota fiscal ou saldo liberado no Mercado Pago.
- Comprovantes duplicados/divergentes e cobranças sem identificação ficam fora dos totais, com aviso. Estorno sem reembolso confirmado neste módulo requer conferência no provedor e gera aviso quando a cobrança entra no conjunto consultado. Recebimentos em revisão manual entram como dinheiro recebido e ficam sinalizados.
- Dois recebimentos distintos do mesmo pedido entram individualmente no financeiro e geram aviso. O pedido e seus produtos são contados uma vez no período.
- Ticket médio: recebimentos do período divididos por pedidos distintos com recebimento no período. Não é ticket líquido de devoluções.
- Produtos: itens históricos dos pedidos com recebimento no período, por variante/nome/cor/tamanho; inclui compras depois reembolsadas, sem frete ou abatimento de devoluções. Não inferir lucro ou vendas líquidas deste ranking.

### Testes e dados antigos

O schema histórico não armazena `live_mode` ou ambiente da cobrança. O relatório reconhece testes pelo prefixo ORDTST no identificador da Order. O filtro padrão exclui esses testes e cobranças sem identificador válido; IDs válidos ORD sem esse marcador ficam identificados como “Sem marcador de teste”, não como prova independente de ambiente real. O filtro “Vendas e testes” contém aviso explícito.

Não há backfill por suposição, exclusão de dados antigos nem consulta ao provedor para reclassificar histórico. O responsável deve conferir registros legados quando necessário. Movimentos externos ao fluxo registrado na loja (por exemplo, devolução/contestação ainda não conciliada) não são inventados pelo relatório.

### CSV

Download autenticado, UTF-8 com BOM, separador ponto e vírgula, valores monetários com vírgula decimal, campos entre aspas e proteção contra fórmulas de planilha em texto. Observações do relatório acompanham os registros exportados, inclusive se não houver lançamento válido. Campos de contato/endereço dos clientes não entram no CSV financeiro.

## Validação

Testes cobrem autorização antes de consultas, seleção restrita de dados, paginação/filtros, limites, fechamento do dia em São Paulo, separação de testes, comprovantes repetidos, centavos, reembolso de compra antiga, cancelamento ainda não reembolsado, contagem por pedido e CSV. Telas conferidas em 1440 e 390 px com sessão/banco simulados. Rotas do build real sem sessão redirecionam para login e a exportação retorna 403. Nenhum banco ou pagamento de produção é usado pelos testes.
