import Link from "next/link";
import { consultarAceiteCliente } from "../../../../src/repositories/aceiteCadastroRepository";
import { notFound } from "next/navigation";
import { exigirAdministradorGestao } from "../../../../src/utils/adminGestao";
import { consultarClienteGestao } from "../../../../src/repositories/gestaoAdminRepository";
import { dataHoraGestao, idGestao, moedaGestao, paginaGestao, rotuloGestao, type ParametrosGestao } from "../../../../src/services/gestaoAdminFiltros";
import { CabecalhoGestao, PaginacaoGestao } from "../../_components/Gestao";
export const dynamic = "force-dynamic";
export default async function ClientePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<ParametrosGestao> }) {
  await exigirAdministradorGestao();
  let id: number, pagina: number;
  try { id = idGestao((await params).id); pagina = paginaGestao(await searchParams); } catch { notFound(); }
  const dados = await consultarClienteGestao(id, pagina);
  if (!dados) notFound();
  const { cliente: c, pedidos } = dados;
  const registroAceite = await consultarAceiteCliente(id);
  return <main className="gestao"><CabecalhoGestao titulo={`${c.nome} ${c.sobrenome}`} descricao={`Cadastro #${c.id}. Dados disponíveis somente para a administração.`} />
    <div className="acoes"><Link className="botao secundario" href="/admin/clientes">Todos os clientes</Link><Link className="botao" href="/admin/pedidos?situacao=todos">Gerenciar pedidos</Link></div>
    <section className="bloco"><h2>Dados cadastrais</h2><dl><dt>E-mail</dt><dd>{c.email}</dd><dt>Telefone</dt><dd>{c.telefone || "Não informado"}</dd><dt>Cadastrado em</dt><dd>{dataHoraGestao(c.criadoEm)}</dd><dt>Pedidos</dt><dd>{c._count.pedidos}</dd></dl><p className="muted">O cliente mantém seus dados pela própria conta na loja.</p></section>
    <section className="bloco" style={{ marginTop: 24 }}><h2>Termos e privacidade no cadastro</h2>
      {registroAceite.aceite ? <dl>
        <dt>Aceite registrado</dt><dd>{dataHoraGestao(registroAceite.aceite.aceitoEm)}</dd>
        <dt>Termos de Uso</dt><dd>{registroAceite.aceite.termosVersao}</dd>
        <dt>Ciência da privacidade</dt><dd>{registroAceite.aceite.privacidadeVersao}</dd>
      </dl> : <p>{registroAceite.disponivel ? "Sem registro de aceite no cadastro. Contas anteriores à ativação não recebem aceite retroativo." : "Registro de aceite ainda não disponível. A migração precisa ser aplicada antes de ativar a exigência."}</p>}
    </section>
    <h2 style={{ marginTop: 28 }}>Endereços cadastrados</h2>
    {c.enderecos.length ? <div className="enderecos">{c.enderecos.map(e => <article className="bloco" key={e.id}><h3>{e.apelido || "Endereço"}{e.principal ? " · Principal" : ""}</h3><p>{e.destinatario}<br />{e.logradouro}, {e.numero}{e.complemento ? ` · ${e.complemento}` : ""}<br />{e.bairro} · {e.cidade}/{e.estado}<br />CEP {e.cep}</p></article>)}</div> : <p className="vazio">Nenhum endereço cadastrado.</p>}
    {c._count.enderecos > 10 && <p className="muted">Exibindo os 10 endereços mais recentes, com o principal primeiro.</p>}
    {pedidos.length ? <div className="tabela"><table><caption>Histórico de pedidos deste cliente</caption><thead><tr><th>Pedido</th><th>Data</th><th>Situação</th><th>Última cobrança</th><th>Total</th><th>Entrega</th></tr></thead><tbody>{pedidos.map(p => <tr key={p.id}><td>#{p.id}</td><td>{dataHoraGestao(p.criadoEm)}</td><td>{rotuloGestao(p.status)}</td><td>{p.pagamentos[0] ? rotuloGestao(p.pagamentos[0].status) : "Sem cobrança"}</td><td className="numerico">{moedaGestao(p.valorTotal.toString())}</td><td>{p.entrega?.modalidadeFrete || "Não informada"}</td></tr>)}</tbody></table></div> : <p className="vazio">Nenhum pedido nesta página.</p>}
    <PaginacaoGestao pagina={pagina} total={c._count.pedidos} caminho={`/admin/clientes/${id}`} />
  </main>;
}
