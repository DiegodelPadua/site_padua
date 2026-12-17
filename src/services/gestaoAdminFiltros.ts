export type ParametrosGestao = Record<string, string | string[] | undefined>;
export class FiltroGestaoError extends Error {}

export function textoParametro(parametros: ParametrosGestao, chave: string, limite = 100): string {
  const valor = parametros[chave];
  if (valor === undefined) return "";
  if (typeof valor !== "string" || valor.length > limite) throw new FiltroGestaoError("Filtro inválido. Revise os campos informados.");
  return valor.trim();
}
export function paginaGestao(parametros: ParametrosGestao): number {
  const valor = textoParametro(parametros, "pagina", 6);
  if (!valor) return 1;
  if (!/^[1-9]\d{0,4}$/.test(valor) || Number(valor) > 10000) throw new FiltroGestaoError("Página inválida.");
  return Number(valor);
}
export function idGestao(valor: string): number {
  if (!/^[1-9]\d{0,9}$/.test(valor) || Number(valor) > 2147483647) throw new FiltroGestaoError("Identificador inválido.");
  return Number(valor);
}
export function dataLocal(data: Date): string {
  const partes = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(data);
  return ["year", "month", "day"].map(tipo => partes.find(p => p.type === tipo)!.value).join("-");
}
function validarData(valor: string) {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(valor) || valor < "2020-01-01") throw new FiltroGestaoError("Informe datas válidas a partir de 2020.");
  const instante = new Date(`${valor}T00:00:00Z`);
  if (!Number.isFinite(instante.getTime()) || instante.toISOString().slice(0, 10) !== valor) throw new FiltroGestaoError("Data inválida.");
}
export function filtrosPeriodo(parametros: ParametrosGestao, agora = new Date()) {
  const hoje = dataLocal(agora);
  const inicio = textoParametro(parametros, "inicio", 10) || `${hoje.slice(0, 7)}-01`;
  const fim = textoParametro(parametros, "fim", 10) || hoje;
  validarData(inicio); validarData(fim);
  const de = new Date(`${inicio}T00:00:00-03:00`);
  const ate = new Date(new Date(`${fim}T00:00:00-03:00`).getTime() + 86400000);
  if (de >= ate || ate.getTime() - de.getTime() > 366 * 86400000) throw new FiltroGestaoError("Selecione um período de até 366 dias, com o início anterior ou igual ao fim.");
  const ambiente = textoParametro(parametros, "ambiente", 10) || "vendas";
  if (!["vendas", "testes", "todos"].includes(ambiente)) throw new FiltroGestaoError("Filtro de ambiente inválido.");
  return { inicio, fim, de, ate, ambiente: ambiente as "vendas" | "testes" | "todos" };
}
export type FiltrosPeriodo = ReturnType<typeof filtrosPeriodo>;
export const moedaGestao = (valor: string | number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(valor));
export const dataHoraGestao = (valor: Date | string) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }).format(new Date(valor));
export const rotuloGestao = (valor: string) => valor.toLowerCase().replaceAll("_", " ");
export function urlGestao(caminho: string, parametros: Record<string, string | number | undefined>) {
  const query = new URLSearchParams();
  for (const [chave, valor] of Object.entries(parametros)) if (valor !== undefined && valor !== "") query.set(chave, String(valor));
  return `${caminho}?${query}`;
}
