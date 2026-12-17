const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const load = require('./load-ts.cjs');
const caminho = 'src/services/aceitePoliticasService.ts';
const publicadas = { POLITICAS_CADASTRO_PUBLICADAS: 'true' };
const rascunho = { '../config/publicacaoPoliticas': { POLITICAS_APROVADAS: false } };
const documentos = load('src/politicas/documentos.ts');
const aceite = { aceitePoliticas: true, termosVersao: documentos.termosUso.versao, privacidadeVersao: documentos.politicaPrivacidade.versao };
const usuario = { nome: 'Cliente', sobrenome: 'Teste', email: 'cliente@example.invalid', senha: 'senha1234' };
function auth(env = {}, chamadas = []) {
  return load('src/services/authService.ts', { env, mocks: {
    '../config/publicacaoPoliticas': { POLITICAS_APROVADAS: env.POLITICAS_CADASTRO_PUBLICADAS === 'true' },
    '../repositories/usuarioRepository': {
      buscarUsuarioPorEmail: async () => { chamadas.push('buscar'); return null; },
      criarUsuario: async dados => { chamadas.push(dados); return { id: 3 }; },
    },
    bcryptjs: { default: { hash: async () => 'hash-fixture' } },
  } });
}
test('documentos versionados incluem contato público e hash integral do conteúdo', () => {
  for (const doc of [documentos.termosUso, documentos.politicaPrivacidade]) {
    assert.equal(doc.hash, createHash('sha256').update(doc.conteudo).digest('hex'));
    assert.ok(doc.versao.endsWith(doc.hash.slice(0, 12)));
    assert.match(doc.conteudo, /paduaculture@gmail.com/);
    assert.equal(JSON.parse(doc.conteudo).loja.nome, 'Pádua.Culture');
  }
});
test('rascunhos não exigem aceite nem registram concordância inexistente', async () => {
  const s = load(caminho, { mocks: rascunho });
  assert.equal(s.prepararAceiteCadastro({}), null);
  assert.throws(() => s.prepararAceiteCadastro(aceite), e => e.status === 409);
  const chamadas = [];
  await auth({}, chamadas).cadastrarUsuario(usuario);
  assert.equal(chamadas[1].aceiteCadastro, null);
});
test('cadastro ativo rejeita ausência, falso, texto e números antes de acessar banco', async () => {
  for (const valor of [undefined, false, 'true', 1, {}, []]) {
    const chamadas = [];
    await assert.rejects(() => auth(publicadas, chamadas).cadastrarUsuario({ ...usuario, ...aceite, aceitePoliticas: valor }), e => e.status === 400);
    assert.equal(chamadas.length, 0);
  }
});
test('versões antigas ou ausentes exigem nova leitura antes de criar conta', async () => {
  for (const campos of [{ termosVersao: 'antigo' }, { privacidadeVersao: undefined }, { termosVersao: [aceite.termosVersao] }]) {
    const chamadas = [];
    await assert.rejects(() => auth(publicadas, chamadas).cadastrarUsuario({ ...usuario, ...aceite, ...campos }), e => e.status === 409);
    assert.equal(chamadas.length, 0);
  }
});
test('servidor define data, hashes e snapshots sem confiar nos valores enviados', () => {
  const s = load(caminho, { env: publicadas });
  const antes = Date.now();
  const r = s.prepararAceiteCadastro({ ...aceite, aceitoEm: '1900-01-01', termosHash: 'falso', termosConteudo: 'falso', usuarioId: 999 });
  assert.ok(r.aceitoEm.getTime() >= antes && r.aceitoEm.getTime() <= Date.now());
  assert.equal(r.termosConteudo, documentos.termosUso.conteudo);
  assert.equal(r.privacidadeHash, documentos.politicaPrivacidade.hash);
  assert.equal(r.usuarioId, undefined);
});
test('publicação aprovada é controlada pelo código, sem configuração manual na hospedagem', () => {
  for (const valor of [undefined, 'false', 'TRUE']) {
    const docs = load('src/politicas/documentos.ts', { env: { POLITICAS_CADASTRO_PUBLICADAS: valor } });
    assert.equal(docs.situacaoPublicacaoPoliticas().publicadas, true);
  }
});
test('cadastro com aceite válido entrega snapshots e data ao repository', async () => {
  const chamadas = [];
  const r = await auth(publicadas, chamadas).cadastrarUsuario({ ...usuario, ...aceite });
  assert.equal(r.id, 3); assert.equal(chamadas[1].aceiteCadastro.termosHash, documentos.termosUso.hash);
  assert.equal(chamadas[1].senhaHash, 'hash-fixture'); assert.equal(chamadas[1].senha, undefined);
});
test('usuário e aceite usam a mesma criação aninhada e não expõem comprovante na resposta', async () => {
  let consulta;
  const s = load('src/repositories/usuarioRepository.ts', { mocks: { '../../lib/prisma': { prisma: { usuario: { create: async args => { consulta = args; return { id: 3 }; } } } } } });
  const registro = load(caminho, { env: publicadas }).prepararAceiteCadastro(aceite);
  await s.criarUsuario({ ...usuario, senhaHash: 'hash', aceiteCadastro: registro });
  assert.equal(consulta.data.aceiteCadastro.create.termosVersao, aceite.termosVersao);
  assert.equal(consulta.data.aceiteCadastro.create.usuarioId, undefined);
  assert.equal(consulta.select.aceiteCadastro, undefined); assert.equal(consulta.select.senhaHash, undefined);
});
test('rascunho cria usuário sem referenciar a tabela nova; falha na escrita não retorna sucesso', async () => {
  let consulta;
  const s = load('src/repositories/usuarioRepository.ts', { mocks: { '../../lib/prisma': { prisma: { usuario: { create: async args => { consulta = args; throw new Error('FALHA_ATOMICA'); } } } } } });
  await assert.rejects(() => s.criarUsuario({ ...usuario, senhaHash: 'hash', aceiteCadastro: null }), /FALHA_ATOMICA/);
  assert.equal(consulta.data.aceiteCadastro, undefined);
});
test('migração é aditiva, não cria aceites retroativos nem modifica coluna de usuários', () => {
  const sql = fs.readFileSync('prisma/migrations/20261217_aceite_cadastro/migration.sql', 'utf8');
  assert.match(sql, /CREATE TABLE `aceites_cadastro`/);
  assert.match(sql, /UNIQUE INDEX `aceites_cadastro_usuarioId_key`/);
  assert.match(sql, /REFERENCES `usuarios`\(`id`\)/);
  assert.doesNotMatch(sql, /^\s*(?:INSERT|UPDATE|DELETE|DROP|TRUNCATE)\b/im);
  assert.doesNotMatch(sql, /ALTER TABLE `usuarios`/);
});
test('páginas públicas não exibem rascunhos e login permanece sem exigir termos', async () => {
  const mocks = { ...rascunho, 'next/navigation': { notFound: () => { throw new Error('NAO_PUBLICADO'); } }, './politicas.css': {} };
  for (const slug of ['termos', 'privacidade']) {
    const page = load(`app/${slug}/page.tsx`, { mocks });
    await assert.rejects(() => page.default({ searchParams: Promise.resolve({}) }), /NAO_PUBLICADO/);
  }
  const page = load('app/login/page.tsx', { mocks: { ...rascunho, './LoginForm': { default: () => null }, '../../lib/prisma': { prisma: {} } } });
  const r = await page.default();
  assert.equal(r.props.cadastroDisponivel, true); assert.equal(r.props.politicas, null);
});
test('cadastro fica indisponível quando publicação antecede migração, sem bloquear login', async () => {
  const page = load('app/login/page.tsx', { env: publicadas, mocks: {
    './LoginForm': { default: () => null },
    '../../lib/prisma': { prisma: { aceiteCadastro: { findFirst: async () => { throw { code: 'P2021' }; } } } },
  } });
  const r = await page.default();
  assert.equal(r.props.cadastroDisponivel, false); assert.equal(r.props.politicas.termosVersao, aceite.termosVersao);
});
test('admin trata tabela ausente sem inventar aceite de conta antiga', async () => {
  const repo = load('src/repositories/aceiteCadastroRepository.ts', { mocks: { '../../lib/prisma': { prisma: { aceiteCadastro: {
    findUnique: async () => { throw { code: 'P2021' }; }, findFirst: async () => { throw { code: 'P2021' }; },
  } } } } });
  assert.equal((await repo.consultarTabelaAceites()).disponivel, false);
  const r = await repo.consultarAceiteCliente(10); assert.equal(r.disponivel, false); assert.equal(r.aceite, null);
});
test('preview administrativo exige administrador antes de consultar aceites', async () => {
  const page = load('app/admin/politicas/page.tsx', { mocks: {
    './adminAuth': { verificarAdministrador: async () => null },
    'next/navigation': { redirect: () => { throw new Error('LOGIN_OBRIGATORIO'); } },
    './politicas.css': {},
    '../../lib/prisma': { prisma: new Proxy({}, { get() { throw new Error('BANCO_NAO_DEVE_SER_ACESSADO'); } }) },
  } });
  await assert.rejects(() => page.default(), /LOGIN_OBRIGATORIO/);
});
test('controller encaminha versões sem aceitar metadados de prova do navegador', async () => {
  let entrada;
  const c = load('src/controllers/authController.ts', { mocks: {
    '../services/authService': { AuthServiceError: class extends Error {}, cadastrarUsuario: async dados => { entrada = dados; return { id: 1 }; } },
    '../../lib/prisma': { prisma: {} },
  } });
  const req = new Request('https://paduaculture.com.br/api/auth/cadastro', { method: 'POST', headers: { origin: 'https://paduaculture.com.br', 'content-type': 'application/json' }, body: JSON.stringify({ ...usuario, ...aceite, aceitoEm: '1900-01-01', perfil: 'ADMIN', usuarioId: 999 }) });
  assert.equal((await c.cadastrarUsuarioController(req)).status, 201);
  assert.equal(entrada.termosVersao, aceite.termosVersao); assert.equal(entrada.aceitoEm, undefined); assert.equal(entrada.usuarioId, undefined); assert.equal(entrada.perfil, undefined);
});
