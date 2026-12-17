import Link from "next/link";
import type { DocumentoPolitica as Documento } from "../../../src/politicas/documentos";
import "./politicas.css";
export default function DocumentoPolitica({ documento, rascunho = false, versaoSolicitada, previsualizacao = false }: { documento: Documento; rascunho?: boolean; versaoSolicitada?: string; previsualizacao?: boolean }) {
  const Titulo = previsualizacao ? "h2" : "h1";
  const TituloSecao = previsualizacao ? "h3" : "h2";
  return <article className="documentoPolitica">
    {!rascunho && <Link href="/">← Voltar à loja</Link>}
    <header><p>PÁDUA.CULTURE</p><Titulo>{documento.titulo}</Titulo><p className="versaoPolitica">Versão: {documento.versao}</p></header>
    {rascunho && <p className="avisoPolitica"><strong>Rascunho para revisão da loja.</strong> Confira identificação, atendimento e condições operacionais antes de publicar e exigir o aceite no cadastro.</p>}
    {versaoSolicitada && versaoSolicitada !== documento.versao && <p className="avisoPolitica" role="status">Este documento foi atualizado. A versão atual está abaixo. Recarregue a página de cadastro para conferir as versões antes de aceitar.</p>}
    {documento.secoes.map(secao => <section key={secao.titulo}><TituloSecao>{secao.titulo}</TituloSecao>{secao.paragrafos.map(p => <p key={p}>{p}</p>)}</section>)}
    <footer>Atendimento e privacidade: <a href="mailto:paduaculture@gmail.com">paduaculture@gmail.com</a></footer>
  </article>;
}
