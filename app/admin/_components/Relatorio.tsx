import Link from "next/link";
import { exigirAdministradorGestao } from "../../../src/utils/adminGestao";
import { consultarRelatorioGestao } from "../../../src/services/relatorioAdminService";
import { dataHoraGestao, filtrosPeriodo, FiltroGestaoError, moedaGestao, rotuloGestao, urlGestao, type ParametrosGestao } from "../../../src/services/gestaoAdminFiltros";
import { CabecalhoGestao, CardsGestao, ErroGestao } from "./Gestao";

export default async function RelatorioGestao({ searchParams, financeiro }: { searchParams: Promise<ParametrosGestao>; financeiro: boolean }) {
  await exigirAdministradorGestao();
  const titulo = financeiro ? "Faturamento" : "Relatórios";
  const caminho = financeiro ? "/admin/faturamento" : "/admin/relatorios";
  let filtro;
  try { filtro = filtrosPeriodo(await searchParams); }
  catch (e) { if (e instanceof FiltroGestaoError) return <ErroGestao titulo={titulo} mensagem={e.message} caminho={caminho} />; throw e; }
  let dados;
  try { dados = await consultarRelatorioGestao(filtro); }
  catch (e) { if (e instanceof FiltroGestaoError) return <ErroGestao titulo={titulo} mensagem={e.message} caminho={caminho} />; throw e; }
  const exportar = (tipo: string) => urlGestao("/api/admin/relatorios/exportar", { inicio: filtro.inicio, fim: filtro.fim, ambiente: filtro.ambiente, tipo });
  return <main className="gestao"><CabecalhoGestao titulo={titulo} descricao={financeiro ? "Recebimentos e reembolsos confirmados no período. Visão gerencial dos valores registrados na loja." : "Acompanhe os pedidos pagos e os produtos com mais unidades vendidas no período."} />
    <form className="filtros" action={caminho}><label>Data inicial<input name="inicio" type="date" defaultValue={filtro.inicio} min="2020-01-01" required /></label><label>Data final<input name="fim" type="date" defaultValue={filtro.fim} min="2020-01-01" required /></label><label>Registros<select name="ambiente" defaultValue={filtro.ambiente}><option value="vendas">Vendas (excluir testes)</option><option value="testes">Somente testes</option><option value="todos">Vendas e testes</option></select></label><button className="botao">Aplicar período</button><Link href={caminho} className="botao secundario">Mês atual</Link></form>
    {filtro.ambiente !== "vendas" && <p className="aviso" role="status">Este filtro inclui pagamentos de teste. Não use os totais como faturamento real.</p>}
    <p className="muted">Datas em São Paulo. Testes são reconhecidos pelo identificador da cobrança; registros sem identificação ficam fora dos totais.</p>
    {dados.avisos.map(aviso => <p className="aviso" role="status" key={aviso}>{aviso}</p>)}
    <CardsGestao itens={[
      { titulo: "Recebimentos confirmados", valor: moedaGestao(dados.recebimentos), detalhe: "Inclui frete e pagamentos em revisão manual" },
      { titulo: "Reembolsos confirmados", valor: moedaGestao(dados.reembolsos), detalhe: "Pela data de confirmação da devolução" },
      { titulo: "Recebimentos menos reembolsos", valor: moedaGestao(dados.saldo), detalhe: "Antes de taxas, custos e impostos" },
      { titulo: "Pedidos com recebimento", valor: dados.pedidosRecebidos, detalhe: `Ticket médio: ${moedaGestao(dados.ticketMedio)}` },
    ]} />
    <p className="muted">Este relatório não representa lucro, saldo disponível no Mercado Pago ou emissão de nota fiscal. Reembolsos de compras antigas podem deixar o saldo do período negativo. Solicitações de cancelamento não reduzem o total até a confirmação do reembolso.</p>
    <div className="acoes"><a href={exportar("lancamentos")} className="botao">Baixar lançamentos CSV</a><a href={exportar("produtos")} className="botao secundario">Baixar produtos CSV</a><Link className="botao secundario" href={urlGestao(financeiro ? "/admin/relatorios" : "/admin/faturamento", { inicio: filtro.inicio, fim: filtro.fim, ambiente: filtro.ambiente })}>{financeiro ? "Ver produtos e evolução" : "Ver lançamentos financeiros"}</Link></div>
    {financeiro ? <>
      {dados.lancamentos.length ? <div className="tabela"><table><caption>Lançamentos · {Math.min(50, dados.lancamentos.length)} de {dados.lancamentos.length} (todos no CSV)</caption><thead><tr><th>Data</th><th>Tipo</th><th>Pedido / cobrança</th><th>Valor</th><th>Método</th><th>Conferência</th></tr></thead><tbody>{dados.lancamentos.slice(0, 50).map(l => <tr key={`${l.tipo}-${l.pagamentoId}`}><td>{dataHoraGestao(l.data)}</td><td>{l.tipo}</td><td>Pedido #{l.pedidoId}<br />Cobrança #{l.pagamentoId}</td><td className="numerico">{moedaGestao(l.valor)}</td><td>{rotuloGestao(l.metodo)}</td><td>{l.ambiente === "testes" ? "Teste" : "Sem marcador de teste"}{l.revisao && <><br /><span className="tag">Revisão manual</span></>}</td></tr>)}</tbody></table></div> : <p className="vazio">Nenhum lançamento confirmado neste período e filtro.</p>}
    </> : <>
      {dados.dias.length ? <div className="tabela"><table><caption>Evolução diária · somente dias com movimentação</caption><thead><tr><th>Dia</th><th>Recebimentos</th><th>Reembolsos</th><th>Diferença</th></tr></thead><tbody>{dados.dias.map(d => <tr key={d.dia}><td>{d.dia.split("-").reverse().join("/")}</td><td className="numerico">{moedaGestao(d.recebimentos)}</td><td className="numerico">{moedaGestao(d.reembolsos)}</td><td className="numerico">{moedaGestao(d.saldo)}</td></tr>)}</tbody></table></div> : <p className="vazio">Nenhuma movimentação confirmada neste período e filtro.</p>}
      <p className="muted">Produtos abaixo: itens de pedidos com recebimento no período, incluindo compras posteriormente reembolsadas. O valor dos itens não inclui frete e não desconta devoluções.</p>
      {dados.produtos.length ? <div className="tabela"><table><caption>Produtos por unidades em pedidos pagos · até 50 resultados (todos no CSV)</caption><thead><tr><th>Produto</th><th>Cor / tamanho</th><th>Unidades</th><th>Valor dos itens</th></tr></thead><tbody>{dados.produtos.slice(0, 50).map((p, i) => <tr key={i}><td>{p.nome}</td><td>{p.cor} · {p.tamanho}</td><td>{p.quantidade}</td><td className="numerico">{moedaGestao(p.valor)}</td></tr>)}</tbody></table></div> : <p className="vazio">Nenhum produto em pedido pago neste período.</p>}
    </>}
  </main>;
}
