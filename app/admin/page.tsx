import Link from "next/link";
import { prisma } from "../../lib/prisma";
import { exigirAdministradorGestao } from "../../src/utils/adminGestao";
import { filtrosPeriodo, moedaGestao } from "../../src/services/gestaoAdminFiltros";
import { consultarRelatorioGestao } from "../../src/services/relatorioAdminService";
import { CardsGestao } from "./_components/Gestao";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const modulos = [
  { titulo: "TERMOS E PRIVACIDADE", descricao: "Revise os documentos da loja e confira a preparação do aceite no cadastro.", href: "/admin/politicas" },
  { titulo: "PRODUTOS", descricao: "Cadastre peças, gerencie imagens, variantes e publicação.", href: "/admin/produtos" },
  { titulo: "CATEGORIAS", descricao: "Organize as categorias utilizadas na loja.", href: "/admin/categorias" },
  { titulo: "PEDIDOS", descricao: "Acompanhe compras, pagamentos, entregas e cancelamentos.", href: "/admin/pedidos" },
  { titulo: "CLIENTES", descricao: "Busque cadastros e consulte contatos, endereços e histórico de pedidos.", href: "/admin/clientes" },
  { titulo: "ESTOQUE", descricao: "Confira saldos por tamanho e cor, estoque baixo e movimentações.", href: "/admin/estoque" },
  { titulo: "RELATÓRIOS", descricao: "Analise evolução diária e produtos de pedidos pagos. Exporte os dados em CSV.", href: "/admin/relatorios" },
  { titulo: "FATURAMENTO", descricao: "Consulte recebimentos e reembolsos confirmados por período.", href: "/admin/faturamento" },
];
export default async function AdminPage() {
  const administrador = await exigirAdministradorGestao();
  const periodo = filtrosPeriodo({});
  const [totalProdutos, produtosPublicados, totalPedidos, pedidosCancelados, totalClientes, estoqueBaixo, financeiro] = await Promise.all([
    prisma.produto.count(), prisma.produto.count({ where: { ativo: true, categoria: { ativa: true } } }),
    prisma.pedido.count(), prisma.pedido.count({ where: { status: "CANCELADO" } }),
    prisma.usuario.count({ where: { perfil: "CLIENTE" } }),
    prisma.varianteProduto.count({ where: { ativa: true, quantidade: { lte: 3 }, produto: { ativo: true, categoria: { ativa: true } } } }),
    consultarRelatorioGestao(periodo).catch(() => null),
  ]);
  return <main className="gestao"><header><p className="muted">PÁDUA.CULTURE / ADMIN</p><h1>Painel administrativo</h1><p>Bem-vindo, {administrador.nome}.</p></header>
    <CardsGestao itens={[
      { titulo: "Produtos", valor: totalProdutos, detalhe: `${produtosPublicados} publicado(s)` },
      { titulo: "Pedidos", valor: totalPedidos, detalhe: `${pedidosCancelados} cancelado(s)` },
      { titulo: "Clientes", valor: totalClientes, detalhe: "Cadastros de clientes" },
      { titulo: "Recebimentos do mês", valor: financeiro ? moedaGestao(financeiro.recebimentos) : "Indisponível", detalhe: "Exclui cobranças identificadas como teste" },
      { titulo: "Estoque baixo", valor: estoqueBaixo, detalhe: "Variantes publicadas com até 3 unidades" },
    ]} />
    {(!financeiro || financeiro.avisos.length > 0) && <p className="aviso">Há pendências na apuração financeira. <Link href="/admin/faturamento">Confira o faturamento e os avisos antes de usar os totais.</Link></p>}
    <section style={{ marginTop: 32 }}><h2>Gerenciamento</h2><p className="intro">Acesse as ferramentas de administração da Pádua.Culture.</p><div className="cards">{modulos.map(modulo => <article className="card" key={modulo.titulo} style={{ display: "flex", flexDirection: "column", gap: 16 }}><h3>{modulo.titulo}</h3><p>{modulo.descricao}</p><Link href={modulo.href} className="botao" style={{ alignSelf: "flex-start", marginTop: "auto" }}>ACESSAR ↗</Link></article>)}</div></section>
    <footer style={{ marginTop: 36, borderTop: "1px solid #ccc", paddingTop: 18 }} className="muted">PÁDUA.CULTURE — ADMINISTRAÇÃO</footer>
  </main>;
}
