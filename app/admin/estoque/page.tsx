import Link from "next/link";
import { exigirAdministradorGestao } from "../../../src/utils/adminGestao";
import { listarEstoqueGestao } from "../../../src/repositories/gestaoAdminRepository";
import { FiltroGestaoError, paginaGestao, textoParametro, type ParametrosGestao } from "../../../src/services/gestaoAdminFiltros";
import { CabecalhoGestao, CardsGestao, ErroGestao, PaginacaoGestao } from "../_components/Gestao";
export const dynamic = "force-dynamic";
export default async function EstoquePage({ searchParams }: { searchParams: Promise<ParametrosGestao> }) {
  await exigirAdministradorGestao();
  let busca: string, situacao: string, pagina: number;
  try {
    const p = await searchParams; busca = textoParametro(p, "busca"); situacao = textoParametro(p, "situacao", 10) || "todos"; pagina = paginaGestao(p);
    if (!["todos", "baixo", "zerado", "inativo"].includes(situacao)) throw new FiltroGestaoError("Situação de estoque inválida.");
  } catch (e) { if (e instanceof FiltroGestaoError) return <ErroGestao titulo="Estoque" mensagem={e.message} caminho="/admin/estoque" />; throw e; }
  const dados = await listarEstoqueGestao(busca, situacao, pagina);
  return <main className="gestao"><CabecalhoGestao titulo="Estoque" descricao="Saldo disponível por produto, tamanho e cor. As unidades reservadas nos pedidos já foram descontadas deste saldo." />
    <form className="filtros" action="/admin/estoque"><label>Produto, SKU, cor ou tamanho<input type="search" name="busca" defaultValue={busca} maxLength={100} /></label><label>Situação<select name="situacao" defaultValue={situacao}><option value="todos">Todas as variantes</option><option value="baixo">Estoque baixo (1 a 3)</option><option value="zerado">Sem estoque</option><option value="inativo">Inativo na loja</option></select></label><button className="botao">Filtrar</button><Link href="/admin/estoque" className="botao secundario">Limpar</Link></form>
    <CardsGestao itens={[{ titulo: "Variantes encontradas", valor: dados.total }, { titulo: "Unidades disponíveis", valor: dados.saldo, detalhe: "Considera todos os resultados do filtro" }]} />
    <p className="muted">Use “Editar variante” para conferir e ajustar o saldo. Alterações de quantidade ficam no histórico.</p>
    {dados.variantes.length ? <div className="tabela"><table><caption>Estoque por variante</caption><thead><tr><th>Produto</th><th>Variante</th><th>SKU</th><th>Disponível</th><th>Publicação</th><th>Ações</th></tr></thead><tbody>{dados.variantes.map(v => <tr key={v.id}><td>{v.produto.nome}</td><td>{v.cor} · {v.tamanho}<br /><span className="muted">#{v.id}</span></td><td>{v.sku || "Não informado"}</td><td><strong>{v.quantidade}</strong><br /><span className="tag">{v.quantidade === 0 ? "Sem estoque" : v.quantidade <= 3 ? "Estoque baixo" : "Disponível"}</span></td><td>{v.ativa && v.produto.ativo && v.produto.categoria.ativa ? "Publicado" : "Inativo na loja"}</td><td><Link href={`/admin/estoque/${v.id}`}>Movimentações</Link><br /><Link href={`/admin/produtos/${v.produto.id}/variantes`}>Editar variante</Link></td></tr>)}</tbody></table></div> : <p className="vazio">Nenhuma variante encontrada para estes filtros ou página.</p>}
    <PaginacaoGestao pagina={pagina} total={dados.total} caminho="/admin/estoque" filtros={{ busca, situacao }} />
  </main>;
}
