const test = require('node:test');
const assert = require('node:assert/strict');
const { Prisma } = require('@prisma/client');
const load = require('./load-ts.cjs');
const D = n => new Prisma.Decimal(n);
const { RETIRADA_LOCAL_ID, MODALIDADE_RETIRADA_LOCAL } = load('src/utils/modalidadesEntrega.ts');
const opcao = (id, nome, transportadora, preco = 20, prazoDias = 5) => ({ id, nome, transportadora, preco, prazoDias });
const selecionar = load('src/utils/opcoesFrete.ts').selecionarFretesPermitidos;

test('mostra somente PAC, SEDEX e Jadlog Package, no máximo uma de cada', () => {
  const resultado = selecionar([
    opcao(10, 'Expresso', 'Loggi', 1), opcao(1, 'PAC', 'Correios', 30),
    opcao(2, 'SEDEX', 'Correios', 40), opcao(3, '.Package', 'Jadlog', 25),
    opcao(4, '.Com', 'Jadlog', 15), opcao(5, 'PAC', 'Correios', 20),
    opcao(6, 'SEDEX 10', 'Correios', 80),
  ]);
  assert.equal(resultado.length, 3);
  assert.deepEqual(Array.from(resultado, x => x.id), [5, 2, 3]);
});
test('serviços ausentes não são inventados nem substituídos por outra transportadora', () => {
  assert.equal(selecionar([opcao(10, 'Expresso', 'Loggi')]).length, 0);
  assert.equal(selecionar([opcao(1, 'PAC', 'Correios')]).length, 1);
});
test('ignora valores inválidos e o ID interno da retirada nos fretes externos', () => {
  assert.equal(selecionar([
    opcao(1, 'PAC', 'Correios', NaN), opcao(2, 'SEDEX', 'Correios', -1),
    opcao(RETIRADA_LOCAL_ID, 'PAC', 'Correios', 0),
  ]).length, 0);
});
test('cotação real do serviço aplica a mesma seleção antes de retornar ao checkout', async () => {
  const service = load('src/services/melhorEnvioService.ts', {
    env: { MELHOR_ENVIO_TOKEN: 'ficticio', MELHOR_ENVIO_CEP_ORIGEM: '06400000', MELHOR_ENVIO_USER_AGENT: 'teste', MELHOR_ENVIO_AMBIENTE: 'sandbox' },
    fetch: async () => Response.json([
      { id: 1, name: 'PAC', company: { name: 'Correios' }, price: '20.00' },
      { id: 2, name: 'SEDEX', company: { name: 'Correios' }, price: '30.00' },
      { id: 3, name: '.Package', company: { name: 'Jadlog' }, price: '25.00' },
      { id: 4, name: 'Expresso', company: { name: 'Azul Cargo' }, price: '10.00' },
    ]),
  });
  const resultado = await service.cotarFreteMelhorEnvio({ cepDestino: '01001000', volumes: [{ width: 25, height: 5, length: 30, weight: 1 }], valorSegurado: 100 });
  assert.deepEqual(Array.from(resultado, x => x.id), [1, 2, 3]);
});
function pedidoService(options = {}) {
  let cotacoes = 0;
  const service = load('src/services/pedidoService.ts', { mocks: {
    '../repositories/pedidoRepository': {
      buscarEnderecoDoCliente: async () => options.semEndereco ? null : ({ id: 2, cep: '01001000' }),
      buscarVariantesDoPedido: async () => [{ id: 42, tamanho: 'M', cor: 'Preto', quantidade: options.semEstoque ? 0 : 3,
        produto: { nome: 'Peça', preco: D(100), precoPromocional: null, pesoGramas: 300, categoria: { slug: 'camisetas' } } }],
    },
    './melhorEnvioService': { cotarFreteMelhorEnvio: async () => { cotacoes++; return selecionar([opcao(1, 'PAC', 'Correios', 20)]); } },
    ...(options.desativada ? { '../config/retiradaLocal': { retiradaLocalDisponivel: () => false, regiaoRetiradaLocal: () => '' } } : {}),
  }});
  return { service, cotacoes: () => cotacoes };
}
const dados = freteId => ({ enderecoId: 2, freteId, itens: [{ variantId: 42, quantity: 1 }] });
test('retirada em Barueri tem valor zero calculado pelo servidor e não consulta transportadora', async () => {
  const p = pedidoService();
  const resultado = await p.service.prepararPedidoComFrete(1, { ...dados(RETIRADA_LOCAL_ID), valorFrete: 999, valorTotal: 1 });
  assert.equal(resultado.valorFrete.toFixed(2), '0.00');
  assert.equal(resultado.valorTotal.toFixed(2), '100.00');
  assert.equal(resultado.frete.nome, MODALIDADE_RETIRADA_LOCAL);
  assert.match(resultado.frete.transportadora, /Barueri.*SP/);
  assert.equal(p.cotacoes(), 0);
});
test('retirada mantém validação de propriedade, estoque e disponibilidade', async () => {
  for (const options of [{ semEndereco: true }, { semEstoque: true }, { desativada: true }]) {
    const p = pedidoService(options);
    await assert.rejects(p.service.prepararPedidoComFrete(1, dados(RETIRADA_LOCAL_ID)));
    assert.equal(p.cotacoes(), 0);
  }
});
test('pedido com frete não pode forjar preço zero nem selecionar modalidade removida', async () => {
  const p = pedidoService();
  const resultado = await p.service.prepararPedidoComFrete(1, { ...dados(1), valorFrete: 0 });
  assert.equal(resultado.valorFrete.toFixed(2), '20.00');
  await assert.rejects(p.service.prepararPedidoComFrete(1, dados(99)));
});
function banco(retirada = true, overrides = {}) {
  const p = {
    id: 5, status: 'CONFIRMADO', valorTotal: D(100),
    entrega: { modalidadeFrete: retirada ? MODALIDADE_RETIRADA_LOCAL : 'PAC', status: 'PENDENTE', transportadora: retirada ? 'Retirada em Barueri — SP' : 'Correios', codigoRastreamento: null, urlRastreamento: null, melhorEnvioId: null, dataPostagem: null, dataEntrega: null },
    pagamentos: [{ status: 'APROVADO', valor: D(100), identificadorExterno: 'ORD123', reembolso: null, transacoes: [{ tipo: 'APROVACAO_MP', status: 'CONFIRMADO', identificadorExterno: 'PAY123', valor: D(100) }] }],
    solicitacoesCancelamento: [], itens: [{ varianteId: 42, quantidade: 1 }],
    movimentacoesEstoque: [{ varianteId: 42, tipo: 'RESERVA', quantidade: 1 }], ...overrides,
  };
  const historicos = [];
  let fila = Promise.resolve();
  const tx = {
    $queryRaw: async () => [{ id: 5 }], usuario: { findUnique: async () => ({ perfil: 'ADMIN' }) },
    pedido: { findUniqueOrThrow: async () => p, update: async ({ data }) => Object.assign(p, data) },
    entrega: { update: async ({ data }) => Object.assign(p.entrega, data) },
    historicoPedido: { create: async ({ data }) => { historicos.push(data); } },
  };
  const prisma = { pedido: { findUnique: async () => p }, $transaction: callback => {
    const operacao = fila.then(() => callback(tx)); fila = operacao.catch(() => undefined); return operacao;
  }};
  const service = load('src/repositories/entregaRepository.ts', { mocks: { '../../lib/prisma': { prisma } } });
  return { p, service, historicos };
}
test('retirada segue preparação e conclusão presencial, sem postagem e sem segunda baixa de estoque', async () => {
  const b = banco();
  assert.equal((await b.service.consultarEntregaNoBanco(5)).proximaAcao, 'preparar');
  await b.service.registrarEtapaEntrega(5, 1, 'preparar', 'CONFIRMADO', null);
  assert.equal((await b.service.consultarEntregaNoBanco(5)).proximaAcao, 'retirar');
  const resultados = await Promise.all([1, 2].map(() => b.service.registrarEtapaEntrega(5, 1, 'retirar', 'EM_PREPARACAO', null)));
  assert.equal(resultados.filter(r => r.jaAplicado).length, 1);
  assert.equal(b.p.status, 'ENTREGUE'); assert.equal(b.p.entrega.status, 'ENTREGUE');
  assert.equal(b.p.entrega.dataPostagem, null); assert.equal(b.p.entrega.codigoRastreamento, null);
  assert.ok(b.p.entrega.dataEntrega); assert.equal(b.historicos.length, 2);
  assert.equal(b.p.movimentacoesEstoque.length, 1);
  assert.equal((await b.service.consultarEntregaNoBanco(5)).proximaAcao, null);
});
test('retirada sem pagamento conciliado ou com cancelamento em aberto permanece bloqueada', async () => {
  for (const overrides of [{ pagamentos: [] }, { solicitacoesCancelamento: [{ id: 1 }] }]) {
    const b = banco(true, overrides);
    assert.ok((await b.service.consultarEntregaNoBanco(5)).motivoBloqueio);
    await assert.rejects(b.service.registrarEtapaEntrega(5, 1, 'preparar', 'CONFIRMADO', null));
    assert.equal(b.historicos.length, 0);
  }
});
test('não permite transformar uma retirada em envio nem uma entrega postal em retirada', async () => {
  const envio = { transportadora: 'Correios', codigoRastreamento: 'TESTE123', urlRastreamento: null };
  const retirada = banco();
  await retirada.service.registrarEtapaEntrega(5, 1, 'preparar', 'CONFIRMADO', null);
  await assert.rejects(retirada.service.registrarEtapaEntrega(5, 1, 'enviar', 'EM_PREPARACAO', envio));
  const postal = banco(false);
  await postal.service.registrarEtapaEntrega(5, 1, 'preparar', 'CONFIRMADO', null);
  await assert.rejects(postal.service.registrarEtapaEntrega(5, 1, 'retirar', 'EM_PREPARACAO', null));
  assert.equal(postal.p.status, 'EM_PREPARACAO');
});
test('entrega postal conserva o fluxo de postagem, rastreamento e conclusão', async () => {
  const b = banco(false);
  await b.service.registrarEtapaEntrega(5, 1, 'preparar', 'CONFIRMADO', null);
  assert.equal((await b.service.consultarEntregaNoBanco(5)).proximaAcao, 'enviar');
  await b.service.registrarEtapaEntrega(5, 1, 'enviar', 'EM_PREPARACAO', { transportadora: 'Correios', codigoRastreamento: 'TESTE123', urlRastreamento: null });
  assert.equal((await b.service.consultarEntregaNoBanco(5)).proximaAcao, 'entregar');
  await b.service.registrarEtapaEntrega(5, 1, 'entregar', 'ENVIADO', null);
  assert.ok(b.p.entrega.dataPostagem); assert.equal(b.p.entrega.codigoRastreamento, 'TESTE123');
  assert.equal(b.p.status, 'ENTREGUE');
});
test('retirada não pode preparar etiqueta mesmo antes do início da preparação', async () => {
  const s = load('src/services/preparacaoEnvioService.ts', { mocks: {
    '../repositories/entregaRepository': { EntregaError: class extends Error {}, consultarEntregaNoBanco: async () => ({ retiradaNoLocal: true, proximaAcao: 'preparar', motivoBloqueio: null }) },
    '../repositories/preparacaoEnvioRepository': {},
  }});
  await assert.rejects(s.prepararEnvioSandbox(5), /retirada no local/);
});
