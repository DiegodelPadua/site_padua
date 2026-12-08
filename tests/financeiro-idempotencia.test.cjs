const test = require('node:test');
const assert = require('node:assert/strict');
const { Prisma } = require('@prisma/client');
const load = require('./load-ts.cjs');
const D = x => new Prisma.Decimal(x);

function bancoAlerta({ proprioReembolso = false, falhaHistorico = false } = {}) {
  const registros = [], historicos = [];
  const estoque = 3;
  let fila = Promise.resolve();
  const tx = {
    $queryRaw: async () => [{ id: 5 }],
    pagamento: { findFirst: async () => ({ valor: D('192.69'), pedido: { status: 'CONFIRMADO' }, reembolso: proprioReembolso ? { id: 1 } : null }) },
    transacaoPagamento: {
      findFirst: async () => registros[0] || null,
      create: async ({ data }) => { registros.push(data); },
    },
    historicoPedido: { create: async ({ data }) => { if (falhaHistorico) throw new Error('falha de histórico'); historicos.push(data); } },
  };
  const prisma = {
    $transaction: callback => {
      const operacao = fila.then(async () => {
        const tamanho = registros.length, historias = historicos.length;
        try { return await callback(tx); }
        catch (erro) { registros.length = tamanho; historicos.length = historias; throw erro; }
      });
      fila = operacao.catch(() => undefined);
      return operacao;
    },
  };
  const service = load('src/repositories/pagamentoRepository.ts', { mocks: { '../../lib/prisma': { prisma } } });
  return { service, registros, historicos, estoque };
}
test('alertas concorrentes/repetidos geram um registro sem mexer em estoque', async () => {
  const banco = bancoAlerta();
  const resultados = await Promise.all(Array.from({ length: 3 }, () => banco.service.registrarAlertaFinanceiroMercadoPago(7, 5, 'ORD123', D('192.69'))));
  assert.equal(resultados.every(Boolean), true);
  assert.equal(banco.registros.length, 1);
  assert.equal(banco.registros[0].status, 'REVISAO_MANUAL');
  assert.equal(banco.historicos.length, 1);
  assert.equal(banco.estoque, 3);
});
test('falha no histórico desfaz o alerta na mesma transação', async () => {
  const banco = bancoAlerta({ falhaHistorico: true });
  await assert.rejects(banco.service.registrarAlertaFinanceiroMercadoPago(7, 5, 'ORD123', D('192.69')));
  assert.equal(banco.registros.length, 0);
});
test('reembolso próprio não recebe alerta duplicado que impediria sua conciliação', async () => {
  const banco = bancoAlerta({ proprioReembolso: true });
  assert.equal(await banco.service.registrarAlertaFinanceiroMercadoPago(7, 5, 'ORD123', D('192.69')), false);
  assert.equal(banco.registros.length, 0);
});
test('resposta incerta do reembolso não autoriza repetir o POST', async () => {
  let envios = 0, confirmacoes = 0;
  const valor = D('192.69');
  const base = {
    id: 2, pedidoId: 5, status: 'APROVADA_PARA_REEMBOLSO', reembolso: null,
    pedido: { status: 'CONFIRMADO', valorTotal: valor, pagamentos: [{
      id: 7, status: 'APROVADO', pagoEm: new Date(), identificadorExterno: 'ORD123', valor,
      transacoes: [{ tipo: 'APROVACAO_MP', status: 'CONFIRMADO', identificadorExterno: 'PAY123', valor }],
    }] },
  };
  let devolvido = false;
  const order = () => ({
    mercadoPagoOrderId: 'ORD123', referenciaExterna: '5', vendedorId: '123',
    valorTotal: '192.69', valorTotalPago: '192.69', ajustesExtras: false,
    status: 'processed', statusDetail: devolvido ? 'refunded' : 'accredited',
    transacoes: [{ id: 'PAY123', status: 'processed', status_detail: 'accredited', amount: '192.69', paid_amount: '192.69' }],
    refunds: devolvido ? [{ id: 'REF123', transacaoId: 'PAY123', valor: '192.69', status: 'processed' }] : [],
  });
  const service = load('src/services/reembolsoService.ts', { mocks: {
    './mercadoPagoAmbienteService': { obterConfiguracaoMercadoPago: () => ({ modo: 'producao' }) },
    '../repositories/cancelamentoRepository': { CancelamentoError: class extends Error {} },
    '../repositories/reembolsoRepository': {
      buscarBaseReembolso: async () => base,
      registrarTentativaReembolso: async () => {
        if (base.reembolso) return { tentativa: base.reembolso, podeEnviar: false };
        base.reembolso = { id: 1, status: 'CONSULTA_NECESSARIA', pagamentoId: 7, orderId: 'ORD123', transacaoId: 'PAY123', vendedorId: '123', valor, chaveIdempotencia: 'chave-persistida' };
        return { tentativa: base.reembolso, podeEnviar: true };
      },
      confirmarReembolsoNoBanco: async () => { confirmacoes++; base.reembolso.status = 'CONFIRMADO'; },
    },
    './mercadoPagoReembolsoService': {
      consultarOrderParaReembolso: async () => order(),
      enviarReembolsoIntegral: async () => { envios++; throw new Error('timeout depois do envio'); },
      mesmoValor: (v, esperado) => typeof v === 'string' && D(v).equals(esperado),
    },
  }});
  assert.equal((await service.processarReembolsoComoAdministrador(2, 1, 'consultar')).status, 'PRONTO');
  assert.equal(envios, 0);
  assert.equal((await service.processarReembolsoComoAdministrador(2, 1, 'executar')).status, 'CONSULTA_NECESSARIA');
  assert.equal((await service.processarReembolsoComoAdministrador(2, 1, 'executar')).status, 'CONSULTA_NECESSARIA');
  assert.equal(envios, 1); assert.equal(confirmacoes, 0);
  devolvido = true;
  assert.equal((await service.processarReembolsoComoAdministrador(2, 1, 'consultar')).status, 'CONFIRMADO');
  assert.equal(envios, 1); assert.equal(confirmacoes, 1);
});
