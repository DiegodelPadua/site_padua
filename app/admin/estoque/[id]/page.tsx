import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirAdministradorGestao } from "../../../../src/utils/adminGestao";
import { consultarMovimentosGestao } from "../../../../src/repositories/gestaoAdminRepository";
import { dataHoraGestao, idGestao, paginaGestao, rotuloGestao, type ParametrosGestao } from "../../../../src/services/gestaoAdminFiltros";
import { CabecalhoGestao, CardsGestao, PaginacaoGestao } from "../../_components/Gestao";
export const dynamic = "force-dynamic";
export default async function MovimentosPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<ParametrosGestao> }) {
  await exigirAdministradorGestao();
  let id: number, pagina: number;
  try { id = idGestao((await params).id); pagina = paginaGestao(await searchParams); } catch { notFound(); }
  const dados = await consultarMovimentosGestao(id, pagina);
  if (!dados) notFound();
  const v = dados.variante;
  return <main className="gestao"><CabecalhoGestao titulo="Movimentações de estoque" descricao={`${v.produto.nome} · ${v.cor} · ${v.tamanho} · SKU ${v.sku || "não informado"}`} />
    <div className="acoes"><Link href="/admin/estoque" className="botao secundario">Voltar ao estoque</Link><Link href={`/admin/produtos/${v.produto.id}/variantes`} className="botao">Editar variante</Link></div>
    <CardsGestao itens={[{ titulo: "Saldo disponível atual", valor: v.quantidade }, { titulo: "Movimentações registradas", valor: dados.total }]} />
    {dados.movimentos.length ? <div className="tabela"><table><caption>Histórico da variante #{id}</caption><thead><tr><th>Data</th><th>Tipo</th><th>Quantidade</th><th>Saldo anterior</th><th>Saldo posterior</th><th>Pedido</th><th>Motivo</th></tr></thead><tbody>{dados.movimentos.map(m => <tr key={m.id}><td>{dataHoraGestao(m.criadoEm)}</td><td>{rotuloGestao(m.tipo)}</td><td>{m.quantidade}</td><td>{m.saldoAnterior}</td><td>{m.saldoPosterior}</td><td>{m.pedidoId ? `#${m.pedidoId}` : "—"}</td><td>{m.motivo || "Não informado"}</td></tr>)}</tbody></table></div> : <p className="vazio">Nenhuma movimentação nesta página. Cadastros antigos podem ter saldo sem histórico inicial.</p>}
    <PaginacaoGestao pagina={pagina} total={dados.total} caminho={`/admin/estoque/${id}`} />
  </main>;
}
