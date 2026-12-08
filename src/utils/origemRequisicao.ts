const origensPublicas = new Set([
  "https://paduaculture.com.br",
  "https://www.paduaculture.com.br",
]);

// O proxy da hospedagem pode fornecer uma request.url interna.
// Em produção, confia somente nos domínios públicos explícitos.
export function origemRequisicaoPermitida(request: Request): boolean {
  const origem = request.headers.get("origin");
  if (!origem) return false;
  if (origensPublicas.has(origem)) return true;
  if (process.env.NODE_ENV === "production") return false;
  try {
    const url = new URL(origem);
    const destino = new URL(request.url);
    return origem === url.origin && url.origin === destino.origin &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  } catch {
    return false;
  }
}
