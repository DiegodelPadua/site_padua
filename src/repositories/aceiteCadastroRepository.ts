import "server-only";
import { prisma } from "../../lib/prisma";
const tabelaAusente = (erro: unknown) => !!erro && typeof erro === "object" && "code" in erro && erro.code === "P2021";
export async function consultarTabelaAceites() {
  try {
    await prisma.aceiteCadastro.findFirst({ select: { id: true } });
    return { disponivel: true };
  } catch (erro) {
    if (tabelaAusente(erro)) return { disponivel: false };
    throw erro;
  }
}
export async function consultarAceiteCliente(usuarioId: number) {
  try {
    const aceite = await prisma.aceiteCadastro.findUnique({ where: { usuarioId }, select: {
      aceitoEm: true, termosVersao: true, privacidadeVersao: true, termosHash: true, privacidadeHash: true,
    } });
    return { disponivel: true, aceite };
  } catch (erro) {
    if (tabelaAusente(erro)) return { disponivel: false, aceite: null };
    throw erro;
  }
}
