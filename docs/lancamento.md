# Lançamento da Pádua Culture

O primeiro lançamento usa a cotação atual de frete e postagem manual.
Comprar etiquetas automaticamente no Melhor Envio não é necessário para começar.

## 1. Incorporar e publicar o código revisado

- Conferir o PR e os resultados de testes, TypeScript e build.
- Incorporar na `main`, que está configurada na Hostinger para implantação automática.
- Aguardar a implantação concluir e conferir o commit publicado.
- Esta revisão não altera o schema nem cria migrações. `prisma generate` continua no postinstall; não é necessário executar migração por causa deste PR.
- A geração do Prisma Client não substitui migrações anteriores que eventualmente estejam pendentes no banco da hospedagem.

## 2. Configurar Mercado Pago de produção

Fazer as alterações de credenciais privadamente na Hostinger. Nunca publicar tokens no GitHub, no PR ou na conversa.

| Variável | Conteúdo |
| --- | --- |
| `MERCADO_PAGO_ACCESS_TOKEN` | Access Token da conta recebedora real |
| `MERCADO_PAGO_CHECKOUT_MODO` | `producao` somente ao ativar vendas reais |
| `MERCADO_PAGO_VENDEDOR_ID` | ID da conta real que receberá as vendas |
| `MERCADO_PAGO_WEBHOOK_SECRET` | Segredo da configuração do webhook de produção |

Enquanto estiver validando com conta de teste, manter o token, segredo e modo de teste correspondentes. Não misturar credenciais dos dois ambientes.

No painel de produção do Mercado Pago, configurar notificações de Order para:

```
https://paduaculture.com.br/api/webhooks/mercadopago
```

A consulta abaixo exige sessão administrativa e só consulta a configuração:

```
https://paduaculture.com.br/api/admin/pagamentos/configuracao
```

Ela permite descobrir o `vendedorId` da credencial sem enviar cobrança, inclusive antes de cadastrar o ID esperado. Com produção pronta, esperar:

```json
{
  "modoConfigurado": "producao",
  "contaTeste": false,
  "vendedorConfere": true,
  "webhookConfigurado": true,
  "configuracaoCoerente": true
}
```

Configuração coerente não comprova entrega do webhook. A compra controlada abaixo é obrigatória para validar a operação.

## 3. Conferir catálogo e operação

- Rever preço, fotografias, peso individual em gramas e estoque físico por cor/tamanho.
- Revisar o estoque usado nos testes; não apagar históricos financeiros ou de estoque para acertar o saldo.
- Publicar somente categorias com embalagem suportada: conferir `capacidadePorCategoria` em `src/services/embalagemFreteService.ts`.
- Produtos já publicados antes da nova validação também precisam dessa conferência.
- Conferir `MELHOR_ENVIO_AMBIENTE=producao`, token, CEP de origem e User-Agent do serviço de cotação.
- Conferir `UPLOAD_DIR`: diretório absoluto e persistente entre implantações, com imagens acessíveis após redeploy.
- Conferir `DATABASE_URL` e `JWT_SECRET` na Hostinger. O banco deve ter as migrações anteriores aplicadas.

## 4. Compra real controlada

Esta etapa envolve dinheiro real e deve ser feita pelo responsável pela loja com uma conta compradora diferente da recebedora. Não usar cartões ou contas de teste.

1. Criar uma compra de valor conhecido e conferir endereço, modalidade de frete e total no Mercado Pago.
2. Concluir o pagamento.
3. Conferir entrega HTTP 200 do webhook e confirmação automática do pedido, sem usar o botão administrativo de sincronização para substituir esta validação.
4. Conferir pagamento aprovado e reserva de estoque: uma redução, sem novo desconto ao confirmar ou preparar.
5. Conferir o pedido na conta do comprador e no painel administrativo.
6. Conferir preparação, postagem manual com rastreamento e acompanhamento pelo comprador.

Se o webhook continuar retornando 502/503, o lançamento fica pendente de diagnóstico nos logs `[MP_WEBHOOK]` da Hostinger. O build e os testes simulados não comprovam que esse problema operacional foi resolvido.

Um eventual reembolso de produção devolve dinheiro real. Exige análise, consulta e confirmação explícita no painel; sua conclusão deve ser conferida no provedor. Não testar em uma compra de cliente sem necessidade. A reposição de estoque continua separada, após conferência física.

## 5. Informações comerciais pendentes

O contato público informado é **paduaculture@gmail.com**, sob a marca **Pádua.Culture**. Os textos foram revisados pelo responsável. O procedimento de ativação automática está em [aceite-cadastro.md](aceite-cadastro.md). Antes de divulgar a loja, conferir e aprovar:

- Rotina de atendimento pelo contato informado e prazo habitual de resposta.
- Identificação comercial e informações de contato aplicáveis ao negócio.
- Condições de frete: origem, preparação, prazo de transporte e acompanhamento.
- Trocas, devoluções e cancelamentos: canal de solicitação, procedimento, prazos aplicáveis e forma de reembolso.
- Privacidade: responsável, dados coletados, finalidades, compartilhamento com pagamento/transporte e canal para solicitações.

Não há dados comerciais inventados ou políticas tratadas como aprovadas nesta revisão.

## Pode ficar para depois

- Compra automática de etiquetas do Melhor Envio.
- Emissão fiscal, custos/taxas e conciliação do saldo disponível do provedor.
- Integração automática de rastreamento e notificações por e-mail.
- Limpeza de componentes React e otimização das imagens sinalizadas pelo lint.

Clientes, estoque, relatórios gerenciais e faturamento foram disponibilizados no painel; consulte [gestao-administrativa.md](gestao-administrativa.md) para critérios e limites.

As reservas com cobrança em andamento não devem ser liberadas só pelo relógio: consultar e conciliar o provedor antes. Os caminhos administrativos existentes atendem essa conferência manual no início da operação.
