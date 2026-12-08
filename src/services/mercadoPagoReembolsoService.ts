import { Prisma } from "@prisma/client";
import { obterConfiguracaoMercadoPago, consultarContaMercadoPago, conferirAmbienteOrder } from "./mercadoPagoAmbienteService";


import {
  validarConsultaOrderMercadoPago,
} from "./mercadoPagoService";

import {
  CancelamentoError,
} from "../repositories/cancelamentoRepository";

const api = "https://api.mercadopago.com";

function configuracao() {
  return obterConfiguracaoMercadoPago().token;
}

function objeto(
  valor: unknown
): Record<string, unknown> {
  if (
    !valor ||
    typeof valor !== "object" ||
    Array.isArray(valor)
  ) {
    throw new CancelamentoError(
      "Resposta financeira inválida do Mercado Pago."
    );
  }

  return valor as Record<string, unknown>;
}

function lista(valor: unknown): unknown[] {
  if (valor === undefined) return [];

  if (!Array.isArray(valor)) {
    throw new CancelamentoError(
      "Ajustes financeiros inválidos."
    );
  }

  return valor;
}

export function extrairConsultaReembolso(
  corpo: unknown,
  orderId: string
) {
  const bruto = objeto(corpo);

  const order =
    validarConsultaOrderMercadoPago(
      bruto,
      orderId
    );

  const grupo =
    bruto.transactions === undefined
      ? {}
      : objeto(bruto.transactions);

  const refunds = lista(grupo.refunds).map(
    (item) => {
      const r = objeto(item);

      if (
        typeof r.id !== "string" ||
        !/^REF[A-Za-z0-9_-]{1,140}$/.test(
          r.id
        ) ||
        typeof r.transaction_id !== "string" ||
        !/^PAY[A-Za-z0-9_-]{1,140}$/.test(
          r.transaction_id
        ) ||
        typeof r.amount !== "string" ||
        !/^\d{1,8}(\.\d{1,2})?$/.test(
          r.amount
        ) ||
        typeof r.status !== "string"
      ) {
        throw new CancelamentoError(
          "Comprovante de reembolso incompleto."
        );
      }

      return {
        id: r.id,
        transacaoId: r.transaction_id,
        valor: r.amount,
        status: r.status,
      };
    }
  );

  const ajustesExtras =
    lista(bruto.refunds).length > 0 || lista(bruto.chargebacks).length > 0 ||
    lista(grupo.chargebacks).length > 0 ||
    lista(grupo.payments).some((item) => {
      const t = objeto(item);

      return (
        lista(t.refunds).length > 0 ||
        lista(t.chargebacks).length > 0
      );
    });

  return {
    ...order,
    refunds,
    ajustesExtras,
  };
}

export async function consultarOrderParaReembolso(orderId: string) {
  const token = configuracao();
  if (obterConfiguracaoMercadoPago().modo === "producao" && /^ORDTST/i.test(orderId)) {
    throw new CancelamentoError("Order de teste não pode ser usada no ambiente de produção.");
  }
  if (!/^ORD[A-Za-z0-9_-]{1,100}$/.test(orderId)) {
    throw new CancelamentoError("Identificador da Order inválido.");
  }
  const [resposta, conta] = await Promise.all([
    fetch(`${api}/v1/orders/${encodeURIComponent(orderId)}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      redirect: "error", cache: "no-store", signal: AbortSignal.timeout(15000),
    }),
    consultarContaMercadoPago(),
  ]);
  if (!resposta.ok) throw new CancelamentoError("Não foi possível consultar a Order.", 503);
  const order = extrairConsultaReembolso(await resposta.json(), orderId);
  conferirAmbienteOrder(order, conta.vendedorId);
  return { ...order, vendedorId: conta.vendedorId };
}

export function mesmoValor(
  valor: string | null | undefined,
  esperado: Prisma.Decimal
) {
  return (
    typeof valor === "string" &&
    /^\d{1,8}(\.\d{1,2})?$/.test(valor) &&
    esperado.isFinite() &&
    esperado.greaterThan(0) &&
    new Prisma.Decimal(valor).equals(
      esperado
    )
  );
}

// A chave precisa estar persistida antes desta chamada.
// O resultado será confirmado por uma consulta GET.
export async function enviarReembolsoIntegral(
  orderId: string,
  chave: string
) {
  const token = configuracao();
  if (obterConfiguracaoMercadoPago().modo === "producao" && /^ORDTST/i.test(orderId)) {
    throw new CancelamentoError("Order de teste não pode ser usada no ambiente de produção.");
  }

  if (
    !/^ORD[A-Za-z0-9_-]{1,100}$/.test(
      orderId
    ) ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      chave
    )
  ) {
    throw new CancelamentoError(
      "Identificação de reembolso inválida."
    );
  }

  const resposta = await fetch(
    `${api}/v1/orders/${encodeURIComponent(orderId)}/refund`,
    {
      method: "POST",

      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "X-Idempotency-Key": chave,
      },

      // Sem corpo e sem valor: reembolso integral.
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    }
  );

  return resposta.status;
}