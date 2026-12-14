// ID interno reservado; não representa um serviço da transportadora.
export const RETIRADA_LOCAL_ID = 2147483647;
export const MODALIDADE_RETIRADA_LOCAL = "Retirada no local";

export function ehRetiradaLocal(entrega: { modalidadeFrete?: string | null } | null | undefined): boolean {
  return entrega?.modalidadeFrete === MODALIDADE_RETIRADA_LOCAL;
}
