import Link from "next/link";
import { urlGestao } from "../../../src/services/gestaoAdminFiltros";
import { TAMANHO_PAGINA_GESTAO } from "../../../src/repositories/gestaoAdminRepository";

export function CabecalhoGestao({ titulo, descricao }: { titulo: string; descricao: string }) {
  return <header><Link href="/admin">← Painel administrativo</Link><h1>{titulo}</h1><p className="intro">{descricao}</p></header>;
}
export function CardsGestao({ itens }: { itens: { titulo: string; valor: string | number; detalhe?: string }[] }) {
  return <section className="cards" aria-label="Indicadores">{itens.map(item => <article className="card" key={item.titulo}><span>{item.titulo}</span><strong>{item.valor}</strong>{item.detalhe && <span>{item.detalhe}</span>}</article>)}</section>;
}
export function PaginacaoGestao({ pagina, total, caminho, filtros = {} }: { pagina: number; total: number; caminho: string; filtros?: Record<string, string | number> }) {
  const paginas = Math.max(1, Math.ceil(total / TAMANHO_PAGINA_GESTAO));
  return <nav className="paginacao" aria-label="Paginação">{pagina > 1 && <Link className="botao secundario" href={urlGestao(caminho, { ...filtros, pagina: pagina - 1 })}>Anterior</Link>}<span>Página {pagina} de {paginas} · {total} registro(s)</span>{pagina < paginas && <Link className="botao secundario" href={urlGestao(caminho, { ...filtros, pagina: pagina + 1 })}>Próxima</Link>}</nav>;
}
export function ErroGestao({ titulo, mensagem, caminho }: { titulo: string; mensagem: string; caminho: string }) {
  return <main className="gestao"><CabecalhoGestao titulo={titulo} descricao="Revise os filtros para continuar." /><p role="alert" className="aviso">{mensagem}</p><Link href={caminho} className="botao">Limpar filtros</Link></main>;
}
