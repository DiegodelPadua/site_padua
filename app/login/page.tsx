import LoginForm from "./LoginForm";
import { termosUso, politicaPrivacidade, situacaoPublicacaoPoliticas } from "../../src/politicas/documentos";
export const dynamic = "force-dynamic";
import { consultarTabelaAceites } from "../../src/repositories/aceiteCadastroRepository";
export default async function LoginPage() {
  const situacao = situacaoPublicacaoPoliticas();
  const tabela = situacao.publicadas
    ? await consultarTabelaAceites().catch(() => ({ disponivel: false }))
    : { disponivel: true };
  return <LoginForm cadastroDisponivel={situacao.cadastroDisponivel && tabela.disponivel} politicas={situacao.publicadas ? {
    termosVersao: termosUso.versao, privacidadeVersao: politicaPrivacidade.versao,
  } : null} />;
}
