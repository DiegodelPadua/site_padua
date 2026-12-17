import "server-only";
import { termosUso, politicaPrivacidade, situacaoPublicacaoPoliticas } from "../politicas/documentos";
export class AceitePoliticasError extends Error {
  constructor(mensagem: string, public readonly status: number) { super(mensagem); this.name = "AceitePoliticasError"; }
}
export type DadosAceiteCadastro = { aceitePoliticas?: unknown; termosVersao?: unknown; privacidadeVersao?: unknown };
export type AceiteCadastroPreparado = {
  termosVersao: string; privacidadeVersao: string; termosHash: string; privacidadeHash: string;
  termosConteudo: string; privacidadeConteudo: string; aceitoEm: Date;
};
export function prepararAceiteCadastro(dados: DadosAceiteCadastro): AceiteCadastroPreparado | null {
  const situacao = situacaoPublicacaoPoliticas();
  if (!situacao.cadastroDisponivel) throw new AceitePoliticasError("O cadastro está temporariamente indisponível. Tente novamente mais tarde.", 503);
  if (!situacao.publicadas) {
    if (dados.aceitePoliticas !== undefined || dados.termosVersao !== undefined || dados.privacidadeVersao !== undefined) {
      throw new AceitePoliticasError("As condições do cadastro foram atualizadas. Recarregue a página antes de continuar.", 409);
    }
    return null;
  }
  if (dados.aceitePoliticas !== true) throw new AceitePoliticasError("Leia e aceite os Termos de Uso e confirme ciência da Política de Privacidade para criar sua conta.", 400);
  if (dados.termosVersao !== termosUso.versao || dados.privacidadeVersao !== politicaPrivacidade.versao) {
    throw new AceitePoliticasError("Os documentos foram atualizados. Recarregue a página e confira as versões atuais antes de criar a conta.", 409);
  }
  return {
    termosVersao: termosUso.versao, privacidadeVersao: politicaPrivacidade.versao,
    termosHash: termosUso.hash, privacidadeHash: politicaPrivacidade.hash,
    termosConteudo: termosUso.conteudo, privacidadeConteudo: politicaPrivacidade.conteudo,
    aceitoEm: new Date(),
  };
}
