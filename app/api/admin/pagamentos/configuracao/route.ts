import { NextResponse } from "next/server";
import { verificarAdministrador } from "../../../../../src/utils/adminAuth";
import { diagnosticarConfiguracaoMercadoPago } from "../../../../../src/services/mercadoPagoAmbienteService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
  try {
    if (!await verificarAdministrador()) {
      return NextResponse.json({ erro: "Acesso administrativo necessário." }, { status: 403, headers });
    }
    return NextResponse.json(await diagnosticarConfiguracaoMercadoPago(), { headers });
  } catch {
    return NextResponse.json({ erro: "Não foi possível conferir a configuração do Mercado Pago." }, { status: 503, headers });
  }
}
