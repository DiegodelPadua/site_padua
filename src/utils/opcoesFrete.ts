import type { OpcaoFrete } from "../services/melhorEnvioService";
import { RETIRADA_LOCAL_ID } from "./modalidadesEntrega";

function normalizar(valor: string) {
  return valor.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

// Mostra uma opção de cada modalidade conhecida, sempre que atendida pelo CEP.
// Não substitui serviços indisponíveis por transportadoras não aprovadas.
export function selecionarFretesPermitidos(opcoes: OpcaoFrete[]): OpcaoFrete[] {
  const selecionados = new Map<number, OpcaoFrete>();
  for (const opcao of opcoes) {
    if (!opcao || typeof opcao !== "object" || Array.isArray(opcao)) continue;
    if (!Number.isSafeInteger(opcao.id) || opcao.id <= 0 || opcao.id === RETIRADA_LOCAL_ID ||
      !Number.isFinite(opcao.preco) || opcao.preco < 0 ||
      typeof opcao.nome !== "string" || typeof opcao.transportadora !== "string") continue;
    const empresa = normalizar(opcao.transportadora);
    const nome = normalizar(opcao.nome).replace(/[.\s]/g, "");
    const grupo = empresa === "correios" && nome === "pac" ? 0
      : empresa === "correios" && nome === "sedex" ? 1
      : empresa === "jadlog" && ["package", "jadlogpackage"].includes(nome) ? 2 : null;
    if (grupo === null) continue;
    const prazo = opcao.prazoDias;
    const atual = {
      ...opcao,
      nome: grupo === 0 ? "PAC" : grupo === 1 ? "SEDEX" : "Package",
      transportadora: grupo === 2 ? "Jadlog" : "Correios",
      prazoDias: prazo !== null && Number.isSafeInteger(prazo) && prazo >= 0 ? prazo : null,
    };
    const anterior = selecionados.get(grupo);
    if (!anterior || atual.preco < anterior.preco ||
      (atual.preco === anterior.preco && atual.id < anterior.id)) selecionados.set(grupo, atual);
  }
  return [...selecionados.entries()].sort(([a], [b]) => a - b).map(([, opcao]) => opcao);
}
