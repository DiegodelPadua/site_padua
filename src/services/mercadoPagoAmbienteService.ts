export type ModoMercadoPago = "teste" | "producao";

export function obterConfiguracaoMercadoPago() {
  const modo = process.env.MERCADO_PAGO_CHECKOUT_MODO;
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim();
  const vendedor = process.env.MERCADO_PAGO_VENDEDOR_ID?.trim();

  if (modo !== "teste" && modo !== "producao") {
    throw new Error("Ambiente do Mercado Pago não configurado.");
  }
  if (!token) throw new Error("Credencial do Mercado Pago não configurada.");
  if (modo === "producao" && (
    !vendedor || !/^[1-9]\d{0,19}$/.test(vendedor) ||
    !process.env.MERCADO_PAGO_WEBHOOK_SECRET?.trim()
  )) {
    throw new Error("Configure o vendedor e o segredo do webhook de produção.");
  }
  return { modo, token, vendedorEsperado: modo === "producao" ? vendedor! : null };
}

async function lerConta() {
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim();
  if (!token) throw new Error("Credencial do Mercado Pago não configurada.");
  const resposta = await fetch("https://api.mercadopago.com/users/me", {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5000),
  });
  if (!resposta.ok) throw new Error("Não foi possível conferir a conta recebedora.");
  const corpo: unknown = await resposta.json();
  if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) {
    throw new Error("Conta recebedora inválida.");
  }
  const conta = corpo as Record<string, unknown>;
  const id = typeof conta.id === "string" && /^[1-9]\d{0,19}$/.test(conta.id)
    ? conta.id
    : typeof conta.id === "number" && Number.isSafeInteger(conta.id) && conta.id > 0
      ? String(conta.id) : null;
  if (!id || conta.site_id !== "MLB" || !Array.isArray(conta.tags) ||
    !conta.tags.every(tag => typeof tag === "string")) {
    throw new Error("Não foi possível reconhecer uma conta brasileira válida.");
  }
  return { vendedorId: id, contaTeste: conta.tags.includes("test_user") };
}

export async function consultarContaMercadoPago() {
  const cfg = obterConfiguracaoMercadoPago();
  const conta = await lerConta();
  if ((cfg.modo === "teste" && !conta.contaTeste) ||
    (cfg.modo === "producao" && (conta.contaTeste || conta.vendedorId !== cfg.vendedorEsperado))) {
    throw new Error("A conta recebedora não corresponde ao ambiente e vendedor configurados.");
  }
  return { ...conta, modo: cfg.modo };
}

export function conferirAmbienteOrder(
  order: { mercadoPagoOrderId: string; vendedorId: string | null; liveMode: boolean | null },
  vendedorId: string
) {
  const { modo, vendedorEsperado } = obterConfiguracaoMercadoPago();
  if (order.vendedorId !== vendedorId ||
    (modo === "teste" && order.liveMode === true) ||
    (modo === "producao" && (vendedorId !== vendedorEsperado ||
      order.liveMode === false || /^ORDTST/i.test(order.mercadoPagoOrderId)))) {
    throw new Error("A Order não corresponde ao vendedor e ambiente atuais.");
  }
}

// Consulta administrativa: não retorna token, segredo ou dados financeiros.
export async function diagnosticarConfiguracaoMercadoPago() {
  const conta = await lerConta();
  const modo = process.env.MERCADO_PAGO_CHECKOUT_MODO ?? null;
  const esperado = process.env.MERCADO_PAGO_VENDEDOR_ID?.trim() ?? null;
  const webhookConfigurado = !!process.env.MERCADO_PAGO_WEBHOOK_SECRET?.trim();
  return {
    modoConfigurado: modo,
    vendedorId: conta.vendedorId,
    contaTeste: conta.contaTeste,
    vendedorConfere: esperado === conta.vendedorId,
    webhookConfigurado,
    configuracaoCoerente: webhookConfigurado && (modo === "teste" ? conta.contaTeste :
      modo === "producao" && !conta.contaTeste && esperado === conta.vendedorId),
  };
}
