const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const script = require('../scripts/preparar-politicas.cjs');
const migracoes = script.carregarMigracoes();
const antigos = migracoes.nomes.filter(nome => nome !== script.ALVO).map(nome => ({ nome, concluidaEm: new Date(), revertidaEm: null, checksum: 'legado' }));
const concluido = { nome: script.ALVO, concluidaEm: new Date(), revertidaEm: null, checksum: migracoes.checksumsAlvo[0] };
const env = { DATABASE_URL: 'mysql://fixture:segredo-fixture@db.example.invalid/loja' };
const silencio = () => {};
function cliente(historico, consultas = []) {
  return { $queryRaw: async partes => { consultas.push(partes[0]); return partes[0].includes('_prisma_migrations') ? historico : []; }, $disconnect: async () => {} };
}
test('somente a migração aprovada pode estar pendente', () => {
  assert.equal(script.planejarMigracao(migracoes, antigos).aplicar, true);
  assert.throws(() => script.planejarMigracao(migracoes, antigos.slice(1)), /outras migrações pendentes/);
});
test('migração incompleta bloqueia automação sem tentar resolver histórico', () => {
  assert.throws(() => script.planejarMigracao(migracoes, [...antigos, { nome: script.ALVO, concluidaEm: null, revertidaEm: null }]), /incompleta/);
});
test('migração aplicada aceita checksums LF/CRLF e rejeita conteúdo divergente', () => {
  for (const checksum of migracoes.checksumsAlvo) assert.equal(script.planejarMigracao(migracoes, [...antigos, { ...concluido, checksum }]).aplicar, false);
  assert.throws(() => script.planejarMigracao(migracoes, [...antigos, { ...concluido, checksum: 'diferente' }]), /não corresponde/);
});
test('arquivo alterado é recusado antes de acessar o banco', () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'padua-migracao-'));
  try {
    const pasta = path.join(raiz, 'prisma/migrations', script.ALVO);
    fs.mkdirSync(pasta, { recursive: true }); fs.writeFileSync(path.join(pasta, 'migration.sql'), 'DROP TABLE usuarios;');
    assert.throws(() => script.carregarMigracoes(raiz), /difere da versão aprovada/);
  } finally { fs.rmSync(raiz, { recursive: true, force: true }); }
});
test('GitHub Actions nunca conecta no banco, mesmo se houver uma variável configurada', async () => {
  let acesso = 0;
  const r = await script.prepararPoliticas({ env: { ...env, GITHUB_ACTIONS: 'true' }, criarCliente: () => { acesso++; }, migrar: () => { acesso++; }, registrar: silencio });
  assert.equal(r.estado, 'ci'); assert.equal(acesso, 0);
});
test('build offline é permitido e inicialização sem conexão configurada é bloqueada', async () => {
  assert.equal((await script.prepararPoliticas({ env: {}, registrar: silencio })).estado, 'offline');
  await assert.rejects(() => script.prepararPoliticas({ env: {}, fase: 'runtime', registrar: silencio }), /DATABASE_URL/);
});
test('aplica uma única migração e confere histórico e colunas antes de liberar inicialização', async () => {
  let clientes = 0, escritas = 0;
  const consultas = [], logs = [];
  const r = await script.prepararPoliticas({ env, migracoes, fase: 'runtime',
    criarCliente: () => cliente(clientes++ === 0 ? antigos : [...antigos, concluido], consultas),
    migrar: recebido => { assert.equal(recebido.DATABASE_URL, env.DATABASE_URL); escritas++; },
    registrar: mensagem => logs.push(mensagem),
  });
  assert.equal(r.estado, 'migrado'); assert.equal(escritas, 1); assert.equal(clientes, 2);
  assert.ok(consultas.some(sql => /FROM aceites_cadastro LIMIT 0/.test(sql)));
  assert.doesNotMatch(logs.join(), /segredo-fixture|db.example.invalid/);
});
test('reinício com migração pronta somente lê histórico e verifica a tabela', async () => {
  let escritas = 0; const consultas = [];
  const r = await script.prepararPoliticas({ env, criarCliente: () => cliente([...antigos, concluido], consultas), migrar: () => { escritas++; }, registrar: silencio });
  assert.equal(r.estado, 'pronto'); assert.equal(escritas, 0); assert.equal(consultas.length, 2);
});
test('pendência antiga interrompe o deploy antes de chamar migrate deploy', async () => {
  let escritas = 0;
  await assert.rejects(() => script.prepararPoliticas({ env, criarCliente: () => cliente(antigos.slice(1)), migrar: () => { escritas++; }, registrar: silencio }), /outras migrações/);
  assert.equal(escritas, 0);
});
test('saída de sucesso da ferramenta não substitui confirmação no histórico', async () => {
  await assert.rejects(() => script.prepararPoliticas({ env, criarCliente: () => cliente(antigos), migrar: () => {}, registrar: silencio }), /não foi confirmada/);
});
test('falha de migração ou tabela incompatível não permite continuar a inicialização', async () => {
  await assert.rejects(() => script.prepararPoliticas({ env, criarCliente: () => cliente(antigos), migrar: () => { throw new Error('MIGRACAO_FALHOU'); }, registrar: silencio }), /MIGRACAO_FALHOU/);
  const c = cliente([...antigos, concluido]);
  c.$queryRaw = async partes => { if (partes[0].includes('_prisma_migrations')) return [...antigos, concluido]; throw new Error('COLUNA_AUSENTE'); };
  await assert.rejects(() => script.prepararPoliticas({ env, fase: 'runtime', criarCliente: () => c, registrar: silencio }), /COLUNA_AUSENTE/);
});
test('bootstrap resolve o binário real do Prisma 7 sem depender do export de tipos do pacote', () => {
  const cli = script.caminhoCliPrisma();
  assert.ok(fs.statSync(cli).isFile()); assert.match(cli, /prisma[/\\]build[/\\]index\.js$/);
});
test('builder sem rede adia a preparação sem executar SQL de migração', async () => {
  let escritas = 0;
  const c = { $queryRaw: async () => { throw new Error('SEM_REDE'); }, $disconnect: async () => {} };
  const r = await script.prepararPoliticas({ env, fase: 'build', criarCliente: () => c, migrar: () => { escritas++; }, registrar: silencio });
  assert.equal(r.estado, 'adiado'); assert.equal(escritas, 0);
  await assert.rejects(() => script.prepararPoliticas({ env, fase: 'runtime', criarCliente: () => c, registrar: silencio }), /SEM_REDE/);
});
