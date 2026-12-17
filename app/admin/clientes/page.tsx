import Link from "next/link";
import { exigirAdministradorGestao } from "../../../src/utils/adminGestao";
import { listarClientesGestao } from "../../../src/repositories/gestaoAdminRepository";
import { dataHoraGestao, FiltroGestaoError, paginaGestao, textoParametro, type ParametrosGestao } from "../../../src/services/gestaoAdminFiltros";
import { CabecalhoGestao, ErroGestao, PaginacaoGestao } from "../_components/Gestao";
export const dynamic = "force-dynamic";
export default async function ClientesPage({ searchParams }: { searchParams: Promise<ParametrosGestao> }) {
  await exigirAdministradorGestao();
  let busca: string, pagina: number;
  try { const p = await searchParams; busca = textoParametro(p, "busca"); pagina = paginaGestao(p); }
  catch (e) { if (e instanceof FiltroGestaoError) return <ErroGestao titulo="Clientes" mensagem={e.message} caminho="/admin/clientes" />; throw e; }
  const dados = await listarClientesGestao(busca, pagina);
  return <main className="gestao">
    <CabecalhoGestao titulo="Clientes" descricao="Consulte os cadastros, contatos, endereços e pedidos dos clientes da loja." />
    <form className="filtros" action="/admin/clientes"><label>Buscar por nome, e-mail ou telefone<input type="search" name="busca" defaultValue={busca} maxLength={100} /></label><button className="botao">Buscar</button><Link href="/admin/clientes" className="botao secundario">Limpar</Link></form>
    <p>{dados.total} cliente(s) encontrado(s). Contas administrativas não entram nesta lista.</p>
    {dados.clientes.length ? <div className="tabela"><table><caption>Cadastros de clientes</caption><thead><tr><th>Cliente</th><th>Contato</th><th>Cadastro</th><th>Pedidos</th><th>Ação</th></tr></thead><tbody>{dados.clientes.map(c => <tr key={c.id}><td><strong>{c.nome} {c.sobrenome}</strong><br /><span className="muted">#{c.id}</span></td><td>{c.email}<br />{c.telefone || "Telefone não informado"}</td><td>{dataHoraGestao(c.criadoEm)}</td><td>{c._count.pedidos}</td><td><Link href={`/admin/clientes/${c.id}`}>Ver cadastro</Link></td></tr>)}</tbody></table></div> : <p className="vazio">Nenhum cliente encontrado para esta busca ou página.</p>}
    <PaginacaoGestao pagina={pagina} total={dados.total} caminho="/admin/clientes" filtros={{ busca }} />
  </main>;
}
