import Link from "next/link";
import { exigirAdministradorGestao } from "../../../src/utils/adminGestao";
import { termosUso, politicaPrivacidade, situacaoPublicacaoPoliticas } from "../../../src/politicas/documentos";
import { consultarTabelaAceites } from "../../../src/repositories/aceiteCadastroRepository";
import DocumentoPolitica from "../../componentes/politicas/DocumentoPolitica";
import { CabecalhoGestao } from "../_components/Gestao";
export const dynamic = "force-dynamic";
export default async function PoliticasAdminPage() {
  await exigirAdministradorGestao();
  const situacao = situacaoPublicacaoPoliticas();
  const tabela = await consultarTabelaAceites();
  return <main className="gestao"><CabecalhoGestao titulo="Termos e privacidade" descricao="Revise os textos apresentados aos novos clientes. O aceite inclui os termos e a ciência da política, sem autorização para publicidade." />
    <section className="bloco"><h2>Situação</h2><p><strong>{situacao.publicadas ? "Publicados — exigência de aceite ativada" : "Rascunhos — não publicados para clientes"}</strong></p>
      <p>{tabela.disponivel ? "Registro de aceite preparado no banco." : "Migração pendente: o registro de aceite ainda não está disponível no banco."}</p>
      {situacao.publicadas && !tabela.disponivel && <p className="aviso" role="alert">A publicação foi ativada antes da migração. Novos cadastros estão indisponíveis até preparar o registro no banco. O login continua disponível.</p>}
      {situacao.configuracaoInvalida && <p className="aviso" role="alert">A configuração de publicação é inválida. O cadastro fica indisponível até sua correção.</p>}
      {!situacao.publicadas && <p className="aviso">Revise identificação da loja, canal de atendimento, condições de entrega, devolução e tratamento de dados. Estes textos são uma proposta para a operação informada; a publicação precisa refletir a prática da loja e os dados comerciais aplicáveis.</p>}
      <p>As contas existentes continuam funcionando e não recebem aceite retroativo. O registro de novos cadastros poderá ser consultado em <Link href="/admin/clientes">Clientes → Ver cadastro</Link>.</p>
      {situacao.publicadas && <div className="acoes"><a className="botao secundario" href="/termos" target="_blank" rel="noopener noreferrer">Ver termos publicados</a><a className="botao secundario" href="/privacidade" target="_blank" rel="noopener noreferrer">Ver privacidade publicada</a></div>}
    </section>
    <div style={{ marginTop: 24 }}><DocumentoPolitica documento={termosUso} rascunho={!situacao.publicadas} previsualizacao /></div>
    <div style={{ marginTop: 24 }}><DocumentoPolitica documento={politicaPrivacidade} rascunho={!situacao.publicadas} previsualizacao /></div>
  </main>;
}
