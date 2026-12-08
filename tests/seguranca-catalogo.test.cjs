const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Prisma } = require('@prisma/client');
const load = require('./load-ts.cjs');
const D = x => new Prisma.Decimal(x);
const req = (origin, url = 'http://internal:3000/api/test') => new Request(url, { headers: origin ? { origin } : {} });

test('origem pública funciona atrás do proxy; domínio externo e Origin ausente são rejeitados', () => {
  const service = load('src/utils/origemRequisicao.ts', { env: { NODE_ENV: 'production' } });
  assert.equal(service.origemRequisicaoPermitida(req('https://paduaculture.com.br')), true);
  assert.equal(service.origemRequisicaoPermitida(req('https://www.paduaculture.com.br')), true);
  for (const origem of [null, 'null', 'https://evil.example', 'https://paduaculture.com.br.evil.example', 'http://localhost:3000', 'https://paduaculture.com.br/path']) {
    assert.equal(service.origemRequisicaoPermitida(req(origem)), false);
  }
});
test('localhost é permitido somente em desenvolvimento e na mesma origem', () => {
  const s = load('src/utils/origemRequisicao.ts', { env: { NODE_ENV: 'development' } });
  assert.equal(s.origemRequisicaoPermitida(req('http://localhost:3000', 'http://localhost:3000/api/test')), true);
  assert.equal(s.origemRequisicaoPermitida(req('http://localhost:3001', 'http://localhost:3000/api/test')), false);
});
test('leitura JSON rejeita tipos inválidos e corpo acima do limite, inclusive Content-Length falso', async () => {
  const s = load('src/utils/lerJsonLimitado.ts');
  const request = (body, type = 'application/json') => new Request('https://paduaculture.com.br/api/auth/login', {
    method: 'POST', headers: { 'content-type': type, 'content-length': '1' }, body,
  });
  assert.equal((await s.lerJsonLimitado(request('{"email":"a@b.com"}'))).email, 'a@b.com');
  for (const body of ['null', '[]', 'invalid']) {
    await assert.rejects(s.lerJsonLimitado(request(body)), e => e.status === 400);
  }
  await assert.rejects(s.lerJsonLimitado(request('{}', 'text/plain')), e => e.status === 415);
  await assert.rejects(s.lerJsonLimitado(request(JSON.stringify({ senha: 'a'.repeat(9000) }))), e => e.status === 413);
});
test('cadastro/login rejeitam tipos incorretos antes de consultar banco ou bcrypt', async () => {
  let chamadas = 0;
  const s = load('src/services/authService.ts', { mocks: {
    '../repositories/usuarioRepository': { buscarUsuarioPorEmail: async () => { chamadas++; throw new Error('consulta indevida'); } },
    bcryptjs: { hash: async () => { chamadas++; }, compare: async () => { chamadas++; } },
  }});
  for (const dados of [null, {}, { email: 12, senha: {} }, { email: 'a@b.com', senha: 'x', nome: {}, sobrenome: 'Teste' }]) {
    await assert.rejects(s.cadastrarUsuario(dados), e => e.status === 400);
  }
  for (const dados of [null, {}, { email: {}, senha: 'x' }]) {
    await assert.rejects(s.autenticarUsuario(dados), e => e.status === 400);
  }
  await assert.rejects(s.cadastrarUsuario({ nome: 'Nome', sobrenome: 'Teste', email: 'invalido', senha: 'senha1234' }), e => e.status === 400);
  await assert.rejects(s.cadastrarUsuario({ nome: 'Nome', sobrenome: 'Teste', email: 'a@b.com', senha: 'á'.repeat(37) }), e => e.status === 400);
  assert.equal(chamadas, 0);
});
test('login bloqueia origem externa e JSON inválido sem autenticar', async () => {
  let consultas = 0;
  const c = load('src/controllers/authController.ts', { env: { NODE_ENV: 'production' }, mocks: {
    '../../lib/prisma': { prisma: {} },
    '../services/authService': {
      AuthServiceError: class extends Error {},
      autenticarUsuario: async () => { consultas++; },
    },
    '../utils/authToken': {},
  }});
  const request = (body, origin) => new Request('http://internal:3000/api/auth/login', {
    method: 'POST', headers: { 'content-type': 'application/json', origin }, body,
  });
  assert.equal((await c.loginController(request('{}', 'https://evil.example'))).status, 403);
  assert.equal((await c.loginController(request('null', 'https://paduaculture.com.br'))).status, 400);
  assert.equal(consultas, 0);
});
test('cadastro administrativo funciona com URL interna da Hostinger e rejeita origens externas', async () => {
  let criado = 0;
  const route = load('app/api/admin/categorias/route.ts', { env: { NODE_ENV: 'production' }, mocks: {
    '../../../../lib/prisma': { prisma: { categoria: {
      findFirst: async () => null, create: async () => { criado++; return { id: 1 }; },
    } } },
    '../../../../src/utils/adminAuth': { verificarAdministrador: async () => ({ id: 1 }) },
  }});
  const request = origin => new Request('http://internal:3000/api/admin/categorias', {
    method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: '{"nome":"Camisetas"}',
  });
  assert.equal((await route.POST(request('https://evil.example'))).status, 403);
  const response = await route.POST(request('https://paduaculture.com.br'));
  assert.equal(response.status, 201);
  assert.equal(criado, 1);
});
test('produto sem peso ou embalagem não pode ser publicado; rascunho continua permitido', async () => {
  let produto = { id: 1, pesoGramas: null, preco: D(100), categoria: { ativa: true, slug: 'camisetas' }, imagens: [{}], variantes: [{ ativa: true, quantidade: 1 }] };
  let updates = 0;
  const route = load('app/api/admin/produtos/[id]/publicacao/route.ts', { mocks: {
    '../../../../../../lib/prisma': { prisma: { produto: { findUnique: async () => produto, update: async () => { updates++; return { id: 1 }; } } } },
    '../../../../../../src/utils/adminAuth': { verificarAdministrador: async () => ({ id: 1 }) },
  }});
  const publicar = ativo => route.PATCH(new Request('http://internal:3000/api/admin/produtos/1/publicacao', {
    method: 'PATCH', headers: { origin: 'https://paduaculture.com.br', 'content-type': 'application/json' }, body: JSON.stringify({ ativo }),
  }), { params: Promise.resolve({ id: '1' }) });
  assert.equal((await publicar(true)).status, 400);
  produto = { ...produto, pesoGramas: 300, categoria: { ativa: true, slug: 'nao-configurada' } };
  assert.equal((await publicar(true)).status, 400);
  assert.equal(updates, 0);
  assert.equal((await publicar(false)).status, 200);
  produto.categoria.slug = 'camisetas';
  assert.equal((await publicar(true)).status, 200);
  assert.equal(updates, 2);
});
test('páginas antigas deixam de esconder o catálogo oficial', async () => {
  for (const slug of ['padua-globe', 'padua-essential', 'padua-1980']) {
    assert.equal(fs.existsSync(path.join(__dirname, '..', 'app/produto', slug, 'page.tsx')), false);
  }
  let filtro;
  const produto = {
    id: 1, nome: 'Pádua Globe', slug: 'padua-globe', descricao: '', preco: D(100), precoPromocional: null,
    categoria: { nome: 'Camisetas', slug: 'camisetas' }, imagens: [],
    variantes: [{ id: 42, tamanho: 'G', cor: 'Preto', quantidade: 3, ativa: true }],
  };
  const page = load('app/produto/[slug]/page.tsx', { mocks: {
    '../../../lib/prisma': { prisma: { produto: { findFirst: async args => { filtro = args.where; return produto; } } } },
    '../../componentes/loja/ProductDetails': { default: () => null, __esModule: true },
  }});
  const result = await page.default({ params: Promise.resolve({ slug: 'padua-globe' }) });
  assert.equal(filtro.slug, 'padua-globe'); assert.equal(filtro.ativo, true); assert.equal(filtro.categoria.ativa, true);
  assert.equal(result.props.produto.variantes[0].id, 42);
});
test('resposta de sessão não pode ser armazenada em cache compartilhado', async () => {
  const controller = load('src/controllers/authController.ts', { mocks: {
    '../../lib/prisma': { prisma: {} },
    '../services/authService': { AuthServiceError: class extends Error {} },
    '../utils/authToken': {},
  }});
  const response = await controller.usuarioAutenticadoController(new Request('https://paduaculture.com.br/api/auth/me'));
  assert.equal(response.status, 401);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.equal(response.headers.get('vary'), 'Cookie');
});
test('pedido autenticado rejeita corpo grande antes de criar ou reservar estoque', async () => {
  const { NextRequest } = require('next/server');
  let criacoes = 0;
  const controller = load('src/controllers/pedidoController.ts', { mocks: {
    '../../lib/prisma': { prisma: { usuario: { findUnique: async () => ({ id: 1, versaoSessao: 1 }) } } },
    '../utils/authToken': { validarAuthToken: async () => ({ usuarioId: 1, versaoSessao: 1 }) },
    '../services/pedidoService': { PedidoServiceError: class extends Error {}, criarNovoPedido: async () => { criacoes++; } },
    '../repositories/pedidoRepository': { ReservaEstoqueError: class extends Error {} },
  }});
  const request = new NextRequest('http://internal:3000/api/pedidos', {
    method: 'POST', headers: { origin: 'https://paduaculture.com.br', cookie: 'padua_session=ficticia', 'content-type': 'application/json' },
    body: JSON.stringify({ itens: 'x'.repeat(9000) }),
  });
  assert.equal((await controller.criarPedidoController(request)).status, 413);
  assert.equal(criacoes, 0);
});
