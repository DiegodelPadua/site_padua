export class RequisicaoJsonError extends Error {
  constructor(mensagem: string, public readonly status: number) {
    super(mensagem);
    this.name = "RequisicaoJsonError";
  }
}

export async function lerJsonLimitado(
  request: Request,
  limite = 8192
): Promise<Record<string, unknown>> {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    throw new RequisicaoJsonError("Envie os dados em JSON.", 415);
  }
  if (!request.body) throw new RequisicaoJsonError("Informe os dados da requisição.", 400);
  const leitor = request.body.getReader();
  const partes: Uint8Array[] = [];
  let tamanho = 0;
  try {
    while (true) {
      const { done, value } = await leitor.read();
      if (done) break;
      tamanho += value.byteLength;
      if (tamanho > limite) {
        await leitor.cancel().catch(() => undefined);
        throw new RequisicaoJsonError("Os dados excedem o tamanho permitido.", 413);
      }
      partes.push(value);
    }
  } finally {
    leitor.releaseLock();
  }
  let dados: unknown;
  try { dados = JSON.parse(Buffer.concat(partes).toString("utf8")); }
  catch { throw new RequisicaoJsonError("JSON inválido.", 400); }
  if (!dados || typeof dados !== "object" || Array.isArray(dados)) {
    throw new RequisicaoJsonError("Dados da requisição inválidos.", 400);
  }
  return dados as Record<string, unknown>;
}
