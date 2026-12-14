// Informação pública. O endereço residencial não é publicado no site.
// Preencher cidade/UF antes de disponibilizar a retirada no checkout.
export const RETIRADA_LOCAL = {
  cidade: "Barueri",
  estado: "SP",
  orientacao: "Endereço e horário a combinar após a confirmação do pedido.",
} as const;

export function retiradaLocalDisponivel(): boolean {
  return RETIRADA_LOCAL.cidade.trim().length > 0 && /^[A-Z]{2}$/.test(RETIRADA_LOCAL.estado);
}

export function regiaoRetiradaLocal(): string {
  return `${RETIRADA_LOCAL.cidade} — ${RETIRADA_LOCAL.estado}`;
}
