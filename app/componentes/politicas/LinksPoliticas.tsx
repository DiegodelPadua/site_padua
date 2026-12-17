import Link from "next/link";
import { situacaoPublicacaoPoliticas } from "../../../src/politicas/documentos";
import "./politicas.css";
export default function LinksPoliticas() {
  if (!situacaoPublicacaoPoliticas().publicadas) return null;
  return <nav className="linksPoliticasLoja" aria-label="Informações legais da loja"><Link href="/termos" target="_blank" rel="noopener noreferrer">Termos de Uso</Link><Link href="/privacidade" target="_blank" rel="noopener noreferrer">Política de Privacidade</Link><a href="mailto:paduaculture@gmail.com">Atendimento</a></nav>;
}
