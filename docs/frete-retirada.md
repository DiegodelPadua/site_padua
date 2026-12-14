# Fretes e retirada no local

O checkout mostra no máximo três serviços retornados pela cotação do Melhor Envio: Correios PAC, Correios SEDEX e Jadlog Package. Serviços indisponíveis para o CEP não são inventados nem substituídos por outras transportadoras. A mesma seleção é aplicada na criação do pedido pelo servidor.

A retirada é uma opção separada, gratuita, em Barueri — SP. O endereço residencial não é publicado: endereço e horário devem ser combinados diretamente após a confirmação do pedido. Cidade e orientação pública ficam em `src/config/retiradaLocal.ts`. O endereço cadastrado do cliente continua sendo validado; selecionar retirada não solicita envio para esse endereço.

O servidor calcula o frete da retirada como zero, preservando a validação de proprietário, itens, preços e estoque. A modalidade e a região são registradas na entrega do pedido. O identificador interno reservado em `src/utils/modalidadesEntrega.ts` não representa um serviço do Melhor Envio.

No painel administrativo, após pagamento confirmado, inicie a preparação e confirme a retirada somente quando os produtos forem entregues ao cliente. Essa confirmação registra a data de entrega e o histórico, sem postagem, rastreamento ou nova baixa de estoque. Pedidos de retirada não permitem preparação de etiqueta Sandbox. Cancelamentos e reembolsos mantêm as conferências existentes.

Não há alteração do schema Prisma nem migração de banco. Publique o código pelo fluxo habitual. A combinação do endereço/horário é manual; não há envio automático de mensagem ao cliente.

Validação: testes automatizados com provedores e banco simulados; conferência do checkout em desktop e celular. Nenhuma cobrança, compra de etiqueta ou reembolso real é executado nesses testes.
