const test = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { Prisma } = require('@prisma/client');
const load = require('./load-ts.cjs');
const decimal = value => new Prisma.Decimal(value);
const env = {
  NODE_ENV: 'production', MERCADO_PAGO_CHECKOUT_MODO: 'producao',
  MERCADO_PAGO_ACCESS_TOKEN: 'credencial-ficticia', MERCADO_PAGO_VENDEDOR_ID: '123',
  MERCADO_PAGO_WEBHOOK_SECRET: 'segredo-ficticio',
};
const conta = (id = 123, tags = []) => async () => Response.json({ id, tags, site_id: 'MLB' });
const ambientePath = 'src/services/mercadoPagoAmbienteService.ts';

test('produção permanece bloqueada sem vendedor, token ou segredo', () => {
  for (const campo of ['MERCADO_PAGO_VENDEDOR_ID', 'MERCADO_PAGO_ACCESS_TOKEN', 'MERCADO_PAGO_WEBHOOK_SECRET']) {
    assert.throws(() => load(ambientePath, { env: { ...env, [campo]: '' } }).obterConfiguracaoMercadoPago());
  }
});
test('conta real autenticada precisa corresponder ao vendedor configurado', async () => {
  await assert.rejects(load(ambientePath, { env, fetch: conta(456) }).consultarContaMercadoPago());
  await assert.rejects(load(ambientePath, { env, fetch: conta(123, ['test_user']) }).consultarContaMercadoPago());
  assert.equal((await load(ambientePath, { env, fetch: conta() }).consultarContaMercadoPago()).vendedorId, '123');
});
test('modo de teste continua exigindo conta de teste', async () => {
  const teste = { ...env, MERCADO_PAGO_CHECKOUT_MODO: 'teste' };
  await assert.rejects(load(ambientePath, { env: teste, fetch: conta() }).consultarContaMercadoPago());
  assert.equal((await load(ambientePath, { env: teste, fetch: conta(123, ['test_user']) }).consultarContaMercadoPago()).contaTeste, true);
});
test('produção rejeita Order de teste, live_mode falso ou vendedor divergente', () => {
  const service = load(ambientePath, { env });
  const order = { mercadoPagoOrderId: 'ORD123', vendedorId: '123', liveMode: null };
  assert.doesNotThrow(() => service.conferirAmbienteOrder(order, '123'));
  for (const mudanca of [{ mercadoPagoOrderId: 'ORDTST123' }, { liveMode: false }, { vendedorId: '456' }]) {
    assert.throws(() => service.conferirAmbienteOrder({ ...order, ...mudanca }, '123'));
  }
  assert.throws(() => service.conferirAmbienteOrder({ ...order, vendedorId: '456' }, '456'));
});
test('diagnóstico administrativo não expõe credenciais nem faz POST', async () => {
  const result = await load(ambientePath, { env, fetch: conta() }).diagnosticarConfiguracaoMercadoPago();
  assert.equal(result.configuracaoCoerente, true);
  assert.equal(JSON.stringify(result).includes(env.MERCADO_PAGO_ACCESS_TOKEN), false);
  assert.equal(JSON.stringify(result).includes(env.MERCADO_PAGO_WEBHOOK_SECRET), false);
});
test('diagnóstico exige administrador antes de consultar o provedor', async () => {
  let consultas = 0;
  const route = load('app/api/admin/pagamentos/configuracao/route.ts', { mocks: {
    '../../../../../src/utils/adminAuth': { verificarAdministrador: async () => null },
    '../../../../../src/services/mercadoPagoAmbienteService': { diagnosticarConfiguracaoMercadoPago: async () => { consultas++; } },
  }});
  const response = await route.GET();
  assert.equal(response.status, 403);
  assert.equal(consultas, 0);
  assert.match(response.headers.get('cache-control'), /no-store/);
});
const orderBruta = () => ({
  id: 'ORD123', type: 'online', processing_mode: 'manual', currency: 'BRL', user_id: 123,
  status: 'processed', status_detail: 'accredited', external_reference: '5',
  total_amount: '192.69', total_paid_amount: '192.69',
  transactions: { payments: [{ id: 'PAY123', status: 'processed', status_detail: 'accredited',
    amount: '192.69', paid_amount: '192.69', payment_method: { id: 'account_money', type: 'account_money' } }] },
});
test('parser detecta devoluções e contestações dentro de transactions', () => {
  const service = load('src/services/mercadoPagoService.ts', { env });
  for (const campo of ['refunds', 'chargebacks']) {
    const order = orderBruta(); order.transactions[campo] = [{ id: 'REF123' }];
    assert.equal(service.validarConsultaOrderMercadoPago(order, order.id).possuiAjustesFinanceiros, true);
    order.transactions[campo] = {}; assert.throws(() => service.validarConsultaOrderMercadoPago(order, order.id));
  }
});
test('URL do checkout não aceita outro domínio ou outra Order', () => {
  const service = load('src/services/mercadoPagoService.ts', { env });
  assert.equal(service.validarUrlCheckoutMercadoPago('https://www.mercadopago.com.br/checkout?order_id=ORD123', 'ORD123'), 'https://www.mercadopago.com.br/checkout?order_id=ORD123');
  for (const url of ['https://evil.example/?order_id=ORD123', 'https://mercadopago.com.br.evil.example/?order_id=ORD123', 'https://mercadopago.com.br/?order_id=ORD456']) {
    assert.throws(() => service.validarUrlCheckoutMercadoPago(url, 'ORD123'));
  }
});
function processador(bruto, options = {}) {
  const chamadas = { aprovacoes: 0, alertas: 0 };
  const parser = load('src/services/mercadoPagoService.ts', { env });
  const service = load('src/services/pagamentoService.ts', { env, mocks: {
    '../repositories/pedidoRepository': {},
    '../repositories/pagamentoRepository': {
      buscarPagamentoPorOrderMercadoPago: async () => ({ id: 7, pedidoId: 5, valor: decimal('192.69'), pedido: { valorTotal: decimal('192.69') } }),
      confirmarPagamentoMercadoPago: async () => { chamadas.aprovacoes++; if (options.falharBanco) throw new Error('banco indisponível'); return { confirmado: true, jaConfirmado: false, exigeRevisao: false }; },
      registrarAlertaFinanceiroMercadoPago: async () => { chamadas.alertas++; return true; },
    },
    './mercadoPagoService': { consultarOrderMercadoPago: async () => parser.validarConsultaOrderMercadoPago(bruto, bruto.id) },
    './mercadoPagoAmbienteService': {
      ...load(ambientePath, { env }), consultarContaMercadoPago: async () => ({ vendedorId: '123' }),
    },
  }});
  return { service, chamadas };
}
test('pagamento integral de produção pode ser confirmado com saldo', async () => {
  const { service, chamadas } = processador(orderBruta());
  assert.equal((await service.processarNotificacaoMercadoPago('ORD123')).confirmado, true);
  assert.equal(chamadas.aprovacoes, 1);
});
test('referência errada, valor parcial ou transações múltiplas não confirmam', async () => {
  const casos = [
    o => { o.external_reference = '6'; }, o => { o.total_paid_amount = '100.00'; },
    o => { o.transactions.payments[0].paid_amount = '100.00'; },
    o => { o.transactions.payments.push({ ...o.transactions.payments[0], id: 'PAY456' }); },
  ];
  for (const modificar of casos) {
    const bruto = orderBruta(); modificar(bruto);
    const { service, chamadas } = processador(bruto);
    assert.equal((await service.processarNotificacaoMercadoPago('ORD123')).confirmado, false);
    assert.equal(chamadas.aprovacoes, 0);
  }
});
test('ajuste financeiro cria alerta e não confirma o atendimento', async () => {
  const bruto = orderBruta(); bruto.transactions.chargebacks = [{ id: 'CB123' }];
  const { service, chamadas } = processador(bruto);
  const result = await service.processarNotificacaoMercadoPago('ORD123');
  assert.equal(result.motivo, 'ALERTA_FINANCEIRO_REGISTRADO');
  assert.equal(chamadas.alertas, 1); assert.equal(chamadas.aprovacoes, 0);
});
test('falha de banco propaga erro e não retorna confirmação', async () => {
  const { service } = processador(orderBruta(), { falharBanco: true });
  await assert.rejects(service.processarNotificacaoMercadoPago('ORD123'));
});
test('reembolso esperado não é confundido com ajuste adicional', () => {
  const service = load('src/services/mercadoPagoReembolsoService.ts', { env });
  const bruto = orderBruta();
  bruto.transactions.refunds = [{ id: 'REF123', transaction_id: 'PAY123', amount: '192.69', status: 'processed' }];
  const result = service.extrairConsultaReembolso(bruto, bruto.id);
  assert.equal(result.ajustesExtras, false); assert.equal(result.refunds[0].valor, '192.69');
  bruto.transactions.chargebacks = [{}];
  assert.equal(service.extrairConsultaReembolso(bruto, bruto.id).ajustesExtras, true);
});
test('produção rejeita reembolso de teste antes de enviar qualquer HTTP', async () => {
  let http = 0;
  const service = load('src/services/mercadoPagoReembolsoService.ts', { env, fetch: async () => { http++; throw new Error(); } });
  await assert.rejects(service.enviarReembolsoIntegral('ORDTST123', '21fe1f49-fc5c-44ba-98ef-3256ed4c87ee'));
  assert.equal(http, 0);
});
test('assinatura válida aceita; assinatura adulterada ou expirada rejeita', () => {
  const secret = env.MERCADO_PAGO_WEBHOOK_SECRET;
  const service = load('src/utils/validarAssinaturaMercadoPago.ts', { env });
  const assinatura = timestamp => `ts=${timestamp},v1=${createHmac('sha256', secret).update(`id:ORD123;request-id:req123;ts:${timestamp};`).digest('hex')}`;
  const dados = { requestId: 'req123', dataId: 'ORD123', assinatura: assinatura(String(Date.now())) };
  assert.equal(service.validarAssinaturaMercadoPago(dados), true);
  assert.equal(service.validarAssinaturaMercadoPago({ ...dados, dataId: 'ORD456' }), false);
  assert.equal(service.validarAssinaturaMercadoPago({ ...dados, assinatura: assinatura(String(Date.now() - 600000)) }), false);
});
