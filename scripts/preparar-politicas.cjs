const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { spawnSync } = require('node:child_process');

const ALVO = '20261217_aceite_cadastro';
const CHECKSUM_APROVADO = '099772e9e6dd0d8cb176d72c159f6e924edf0cfbcf7a215b307dee77ab1c0aad';
const RAIZ = path.resolve(__dirname, '..');
class PreparacaoPoliticasError extends Error {}
const sha = texto => createHash('sha256').update(texto).digest('hex');

function carregarMigracoes(raiz = RAIZ) {
  const pasta = path.join(raiz, 'prisma/migrations');
  const nomes = fs.readdirSync(pasta, { withFileTypes: true })
    .filter(item => item.isDirectory() && fs.existsSync(path.join(pasta, item.name, 'migration.sql')))
    .map(item => item.name).sort();
  if (!nomes.includes(ALVO)) throw new PreparacaoPoliticasError('A migração aprovada de aceite não foi encontrada.');
  const sql = fs.readFileSync(path.join(pasta, ALVO, 'migration.sql'), 'utf8').replace(/\r\n/g, '\n');
  if (sha(sql) !== CHECKSUM_APROVADO) throw new PreparacaoPoliticasError('O conteúdo da migração difere da versão aprovada. Nenhuma migração foi executada.');
  return { nomes, checksumsAlvo: [sha(sql), sha(sql.replace(/\n/g, '\r\n'))] };
}

function planejarMigracao(migracoes, historico) {
  if (historico.some(linha => !linha.concluidaEm && !linha.revertidaEm)) {
    throw new PreparacaoPoliticasError('Há uma migração incompleta no banco. A preparação automática foi interrompida sem tentar corrigir ou resolver o histórico.');
  }
  const concluidas = historico.filter(linha => linha.concluidaEm && !linha.revertidaEm);
  const nomesConcluidos = new Set(concluidas.map(linha => linha.nome));
  const pendentes = migracoes.nomes.filter(nome => !nomesConcluidos.has(nome));
  if (pendentes.some(nome => nome !== ALVO)) {
    throw new PreparacaoPoliticasError('Existem outras migrações pendentes. A etapa automática só está autorizada a aplicar a tabela de aceite. Nenhuma migração foi executada.');
  }
  const alvoConcluido = concluidas.filter(linha => linha.nome === ALVO);
  if (alvoConcluido.some(linha => !migracoes.checksumsAlvo.includes(linha.checksum))) {
    throw new PreparacaoPoliticasError('O histórico da migração de aceite não corresponde à versão aprovada. Nenhuma migração foi executada.');
  }
  return { aplicar: !nomesConcluidos.has(ALVO) };
}

async function lerHistorico(prisma) {
  return prisma.$queryRaw`SELECT migration_name AS nome, finished_at AS concluidaEm, rolled_back_at AS revertidaEm, checksum FROM _prisma_migrations`;
}
async function conferirTabela(prisma) {
  // Verifica todas as colunas, sem ler dados de clientes ou documentos aceitos.
  await prisma.$queryRaw`SELECT id, usuarioId, termosVersao, privacidadeVersao, termosHash, privacidadeHash, termosConteudo, privacidadeConteudo, aceitoEm FROM aceites_cadastro LIMIT 0`;
}
function criarPrisma(databaseUrl) {
  const url = new URL(databaseUrl);
  if (url.protocol !== 'mysql:' || !url.hostname || !url.pathname.slice(1)) {
    throw new PreparacaoPoliticasError('A conexão do banco está inválida. A preparação não foi executada.');
  }
  const { PrismaClient } = require('@prisma/client');
  const { PrismaMariaDb } = require('@prisma/adapter-mariadb');
  return new PrismaClient({ adapter: new PrismaMariaDb({
    host: url.hostname, port: Number(url.port || 3306),
    user: decodeURIComponent(url.username), password: decodeURIComponent(url.password),
    database: url.pathname.replace('/', ''), connectionLimit: 1,
    connectTimeout: 10000, acquireTimeout: 10000,
  }) });
}
function caminhoCliPrisma() {
  const manifesto = require.resolve('prisma/package.json');
  const pacote = JSON.parse(fs.readFileSync(manifesto, 'utf8'));
  const cli = path.resolve(path.dirname(manifesto), pacote.bin.prisma);
  if (!fs.statSync(cli).isFile()) throw new PreparacaoPoliticasError('A ferramenta de migração não está disponível na instalação.');
  return cli;
}
function executarMigracao(env) {
  // Usa a configuração privada já presente na hospedagem, nunca uma URL no comando.
  const r = spawnSync(process.execPath, [caminhoCliPrisma(), 'migrate', 'deploy'], {
    cwd: RAIZ, env, encoding: 'utf8', timeout: 120000, maxBuffer: 1024 * 1024,
  });
  if (r.status !== 0) {
    const codigo = `${r.stdout || ''}\n${r.stderr || ''}`.match(/\bP\d{4}\b/)?.[0];
    throw new PreparacaoPoliticasError(`O Prisma não concluiu a migração${codigo ? ` (${codigo})` : ''}. A nova versão não será iniciada; consulte a implantação na hospedagem.`);
  }
}
async function prepararPoliticas({ env = process.env, fase = 'build', criarCliente = criarPrisma, migrar = executarMigracao, registrar = console.log, migracoes = carregarMigracoes() } = {}) {
  if (env.GITHUB_ACTIONS === 'true') {
    registrar('[POLITICAS_DEPLOY] CI: validação sem acesso ao banco de produção.');
    return { estado: 'ci' };
  }
  if (!env.DATABASE_URL) {
    if (fase === 'runtime') throw new PreparacaoPoliticasError('DATABASE_URL não está disponível na inicialização. Nenhuma migração foi executada.');
    registrar('[POLITICAS_DEPLOY] Build sem banco: a preparação será exigida na inicialização.');
    return { estado: 'offline' };
  }
  let cliente;
  let plano;
  try {
    cliente = criarCliente(env.DATABASE_URL);
    try {
      plano = planejarMigracao(migracoes, await lerHistorico(cliente));
      if (!plano.aplicar) await conferirTabela(cliente);
    } finally { await cliente.$disconnect().catch(() => {}); }
  } catch (erro) {
    // Alguns builders não têm rede para o banco; no runtime a conexão é obrigatória.
    // Só adia falha anterior a qualquer tentativa de migração.
    if (fase === 'build' && !(erro instanceof PreparacaoPoliticasError)) {
      registrar('[POLITICAS_DEPLOY] Banco indisponível no builder: preparação obrigatória na inicialização.');
      return { estado: 'adiado' };
    }
    throw erro;
  }
  if (!plano.aplicar) {
    registrar('[POLITICAS_DEPLOY] Tabela de aceite já preparada e conferida.');
    return { estado: 'pronto' };
  }
  registrar('[POLITICAS_DEPLOY] Aplicando somente a migração aprovada de aceite.');
  await migrar(env);
  cliente = criarCliente(env.DATABASE_URL);
  try {
    if (planejarMigracao(migracoes, await lerHistorico(cliente)).aplicar) {
      throw new PreparacaoPoliticasError('A migração não foi confirmada no histórico. A inicialização foi interrompida.');
    }
    await conferirTabela(cliente);
  } finally { await cliente.$disconnect().catch(() => {}); }
  registrar('[POLITICAS_DEPLOY] Migração de aceite aplicada e tabela conferida.');
  return { estado: 'migrado' };
}
module.exports = { ALVO, caminhoCliPrisma, carregarMigracoes, planejarMigracao, prepararPoliticas, PreparacaoPoliticasError };
if (require.main === module) {
  require('@next/env').loadEnvConfig(RAIZ, false, { info() {}, error() {} });
  prepararPoliticas({ fase: process.argv.includes('--runtime') ? 'runtime' : 'build' }).catch(erro => {
    // Não imprime URL, credenciais, respostas SQL ou dados pessoais em logs de build.
    console.error('[POLITICAS_DEPLOY]', erro instanceof PreparacaoPoliticasError ? erro.message : 'Não foi possível conferir a conexão ou o histórico de migrações. Nenhuma correção automática será tentada.');
    process.exitCode = 1;
  });
}
