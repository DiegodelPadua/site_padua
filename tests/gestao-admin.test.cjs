const test = require('node:test');
const assert = require('node:assert/strict');
const { Prisma } = require('@prisma/client');
const load = require('./load-ts.cjs');
const decimal = valor => new Prisma.Decimal(valor);
const filtros = load('src/services/gestaoAdminFiltros.ts');
const service = load('src/services/relatorioAdminService.ts', { mocks: { '../../lib/prisma': { prisma: {} } } });
const filtro = filtros.filtrosPeriodo({ inicio: '2026-12-01', fim: '2026-12-31' });
const data = valor => new Date(valor);
function registro(alteracoes = {}) {
  return { id: 1, pedidoId: 10, valor: decimal('100.10'), status: 'APROVADO', metodo: 'PIX', identificadorExterno: 'ORD01REAL',
    transacoes: [{ id: 1, status: 'CONFIRMADO', valor: decimal('100.10'), criadoEm: data('2026-12-10T12:00:00Z') }],
    reembolso: null,
    pedido: { status: 'CONFIRMADO', itens: [{ varianteId: 1, nomeProduto: 'Peça', cor: 'Preto', tamanho: 'M', quantidade: 1, subtotal: decimal('90.10') }] },
    ...alteracoes,
  };
}
test('datas incluem o dia final inteiro em São Paulo e excluem o dia seguinte', () => {
  assert.equal(filtro.de.toISOString(), '2026-12-01T03:00:00.000Z');
  assert.equal(filtro.ate.toISOString(), '2027-01-01T03:00:00.000Z');
  const r = service.montarRelatorioGestao([
    registro({ id: 1, transacoes: [{ id: 1, status: 'CONFIRMADO', valor: decimal('100.10'), criadoEm: data('2027-01-01T02:59:59Z') }] }),
    registro({ id: 2, transacoes: [{ id: 2, status: 'CONFIRMADO', valor: decimal('100.10'), criadoEm: data('2027-01-01T03:00:00Z') }] }),
  ], filtro);
  assert.equal(r.recebimentos, '100.10'); assert.equal(r.dias[0].dia, '2026-12-31');
});
test('filtros rejeitam datas inexistentes, duplicadas e períodos ilimitados', () => {
  for (const entrada of [{ inicio: '2026-02-30' }, { inicio: ['2026-01-01','2026-01-02'] }, { inicio: '2025-01-01', fim: '2026-12-31' }, { inicio: '2026-12-15', fim: '2026-12-01' }, { ambiente: 'injetado' }]) assert.throws(() => filtros.filtrosPeriodo(entrada));
  assert.equal(filtros.paginaGestao({}), 1);
  for (const pagina of ['0','-1','1.5','10001',['1','2']]) assert.throws(() => filtros.paginaGestao({ pagina }));
});
test('faturamento usa comprovantes, preserva centavos e separa testes por padrão', () => {
  const linhas = [registro(), registro({ id: 2, pedidoId: 11, identificadorExterno: 'ORDTST01TESTE' }), registro({ id: 3, identificadorExterno: null })];
  const vendas = service.montarRelatorioGestao(linhas, filtro);
  assert.equal(vendas.recebimentos, '100.10'); assert.equal(vendas.pedidosRecebidos, 1); assert.match(vendas.avisos.join(), /sem identificação/);
  const todos = service.montarRelatorioGestao(linhas.slice(0, 2), { ...filtro, ambiente: 'todos' });
  assert.equal(todos.recebimentos, '200.20');
  assert.equal(service.montarRelatorioGestao(linhas, { ...filtro, ambiente: 'testes' }).recebimentos, '100.10');
});
test('reembolso de compra antiga entra na data da devolução sem recriar receita', () => {
  const r = service.montarRelatorioGestao([registro({ status: 'ESTORNADO',
    transacoes: [{ id: 1, status: 'CONFIRMADO', valor: decimal('100.10'), criadoEm: data('2026-11-01T12:00:00Z') }],
    reembolso: { id: 5, status: 'CONFIRMADO', valor: decimal('100.10'), criadoEm: data('2026-12-08T12:00:00Z'), confirmadoEm: data('2026-12-10T12:00:00Z') },
  })], filtro);
  assert.equal(r.recebimentos, '0.00'); assert.equal(r.reembolsos, '100.10'); assert.equal(r.saldo, '-100.10'); assert.equal(r.produtos.length, 0);
});
test('compra reembolsada preserva recebimento histórico e lançamento separado', () => {
  const r = service.montarRelatorioGestao([registro({ status: 'ESTORNADO', reembolso: { id: 5, status: 'CONFIRMADO', valor: decimal('100.10'), criadoEm: data('2026-12-11T12:00:00Z'), confirmadoEm: data('2026-12-12T12:00:00Z') } })], filtro);
  assert.equal(r.recebimentos, '100.10'); assert.equal(r.reembolsos, '100.10'); assert.equal(r.saldo, '0.00'); assert.equal(r.lancamentos.length, 2); assert.equal(r.produtos[0].valor, '90.10');
});
test('pagamento pendente não vira receita; reembolso incerto não reduz saldo', () => {
  const r = service.montarRelatorioGestao([
    registro({ id: 2, status: 'PROCESSANDO', transacoes: [] }),
    registro({ reembolso: { id: 1, status: 'CONSULTA_NECESSARIA', valor: decimal('100.10'), criadoEm: data('2026-12-11T12:00:00Z'), confirmadoEm: null } }),
  ], filtro);
  assert.equal(r.recebimentos, '100.10'); assert.equal(r.reembolsos, '0.00'); assert.match(r.avisos.join(), /aguardam consulta/);
});
test('aprovação tardia em revisão representa recebimento e fica sinalizada', () => {
  const r = service.montarRelatorioGestao([registro({ transacoes: [{ id: 1, status: 'REVISAO_MANUAL', valor: decimal('100.10'), criadoEm: data('2026-12-10T12:00:00Z') }] })], filtro);
  assert.equal(r.recebimentos, '100.10'); assert.equal(r.lancamentos[0].revisao, true);
});
test('comprovantes duplicados ou divergentes ficam fora dos totais com aviso', () => {
  const base = registro();
  const r = service.montarRelatorioGestao([registro({ transacoes: [...base.transacoes, ...base.transacoes] }), registro({ id: 2, valor: decimal('100.11') })], filtro);
  assert.equal(r.recebimentos, '0.00'); assert.match(r.avisos.join(), /2 cobrança.*inconsistentes/);
  assert.throws(() => service.montarRelatorioGestao(Array(5001).fill(base), filtro), /5.000/);
});
test('duas cobranças recebidas do mesmo pedido não duplicam produtos ou pedidos', () => {
  const r = service.montarRelatorioGestao([registro(), registro({ id: 2 })], filtro);
  assert.equal(r.recebimentos, '200.20'); assert.equal(r.pedidosRecebidos, 1); assert.equal(r.produtos[0].quantidade, 1);
});
test('CSV preserva UTF-8, aspas, avisos e neutraliza fórmulas em nomes', () => {
  const base = registro(); base.pedido.itens[0].nomeProduto = '=HYPERLINK("x")';
  const r = service.montarRelatorioGestao([base], filtro); r.avisos.push('Conferir registro legado');
  const csv = service.exportarRelatorioGestao(r, 'produtos');
  assert.ok(csv.startsWith('\uFEFF')); assert.match(csv, /'=HYPERLINK\(""x""\)/); assert.match(csv, /Conferir registro legado/); assert.match(csv, /90,10/);
  for (const v of ['=1+1','+SUM(A1)','-cmd','@SUM(A1)','\t =2']) assert.ok(service.celulaCsvGestao(v).startsWith('"\''));
});
test('consulta financeira é limitada e não inclui dados pessoais nem chamadas ao provedor', async () => {
  let argumentos;
  const repo = load('src/repositories/gestaoAdminRepository.ts', { mocks: { '../../lib/prisma': { prisma: { pagamento: { findMany: async p => { argumentos = p; return []; } } } } } });
  await repo.buscarDadosFinanceirosGestao(filtro);
  assert.equal(argumentos.take, 5001); assert.ok(argumentos.where.OR[0].transacoes.some.criadoEm.lt);
  assert.equal(argumentos.select.pedido.select.usuario, undefined);
});
test('busca de estoque combina busca e situação de inativo', async () => {
  let filtroUsado;
  const repo = load('src/repositories/gestaoAdminRepository.ts', { mocks: { '../../lib/prisma': { prisma: { varianteProduto: {
    count: async p => { filtroUsado = p.where; return 0; }, aggregate: async () => ({ _sum: { quantidade: null } }), findMany: async () => [],
  } } } } });
  const r = await repo.listarEstoqueGestao('camiseta', 'inativo', 1);
  assert.equal(filtroUsado.AND.length, 2); assert.equal(r.saldo, 0);
});
test('consulta de clientes seleciona só perfil CLIENTE e nunca senha ou sessão', async () => {
  let consulta;
  const repo = load('src/repositories/gestaoAdminRepository.ts', { mocks: { '../../lib/prisma': { prisma: { usuario: { count: async () => 0, findMany: async p => { consulta = p; return []; } } } } } });
  await repo.listarClientesGestao('cliente', 2);
  assert.equal(consulta.where.perfil, 'CLIENTE'); assert.equal(consulta.skip, 20); assert.equal(consulta.take, 20);
  assert.equal(consulta.select.senhaHash, undefined); assert.equal(consulta.select.versaoSessao, undefined);
});
function rota(auth, consultar = async () => ({ avisos: [] })) {
  return load('app/api/admin/relatorios/exportar/route.ts', { mocks: {
    '../../../../../src/utils/adminAuth': { verificarAdministrador: async () => auth },
    '../../../../../src/services/relatorioAdminService': { consultarRelatorioGestao: consultar, exportarRelatorioGestao: () => '\uFEFF"Tipo"' },
  } });
}
const request = query => ({ nextUrl: new URL('https://paduaculture.com.br/api/admin/relatorios/exportar?' + query) });
test('CSV exige administrador antes de qualquer consulta e nunca permite cache público', async () => {
  let acessos = 0;
  const r = await rota(null, async () => { acessos++; }).GET(request(''));
  assert.equal(r.status, 403); assert.equal(acessos, 0); assert.match(r.headers.get('cache-control'), /private, no-store/);
});
test('exportação rejeita filtros duplicados e retorna anexo privado ao administrador', async () => {
  const admin = { id: 1 };
  assert.equal((await rota(admin).GET(request('inicio=2026-12-01&inicio=2026-12-02'))).status, 400);
  assert.equal((await rota(admin).GET(request('tipo=clientes'))).status, 400);
  const r = await rota(admin).GET(request('inicio=2026-12-01&fim=2026-12-31'));
  assert.equal(r.status, 200); assert.match(r.headers.get('content-disposition'), /attachment; filename="padua-lancamentos-/);
  assert.match(r.headers.get('content-type'), /text\/csv/); assert.equal(r.headers.get('vary'), 'Cookie');
});
test('tela de clientes bloqueia consulta de dados quando sessão não é administrativa', async () => {
  const page = load('app/admin/clientes/page.tsx', { mocks: {
    './adminAuth': { verificarAdministrador: async () => null },
    'next/navigation': { redirect: () => { throw new Error('LOGIN_OBRIGATORIO'); } },
    '../../lib/prisma': { prisma: new Proxy({}, { get() { throw new Error('BANCO_NAO_DEVE_SER_ACESSADO'); } }) },
  } });
  await assert.rejects(() => page.default({ searchParams: Promise.resolve({}) }), /LOGIN_OBRIGATORIO/);
});
test('links de paginação preservam busca sem permitir injetar parâmetros extras', () => {
  const url = filtros.urlGestao('/admin/clientes', { busca: 'Ana & pagina=99', pagina: 2 });
  const p = new URL('https://example.invalid' + url).searchParams;
  assert.equal(p.get('busca'), 'Ana & pagina=99'); assert.equal(p.get('pagina'), '2'); assert.equal(p.getAll('pagina').length, 1);
});
test('avisos do CSV são agregados mesmo com muitos pedidos a conferir', () => {
  const registros = Array.from({ length: 100 }, (_, i) => registro({ id: i + 1, status: 'ESTORNADO' }));
  const r = service.montarRelatorioGestao(registros, filtro);
  assert.equal(r.avisos.length, 2); assert.match(r.avisos.join(), /99 recebimento/); assert.match(r.avisos.join(), /100 pagamento/);
});
