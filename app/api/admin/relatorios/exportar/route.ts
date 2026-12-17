import { NextRequest, NextResponse } from "next/server";
import { verificarAdministrador } from "../../../../../src/utils/adminAuth";
import { filtrosPeriodo, FiltroGestaoError, textoParametro, type ParametrosGestao } from "../../../../../src/services/gestaoAdminFiltros";
import { consultarRelatorioGestao, exportarRelatorioGestao } from "../../../../../src/services/relatorioAdminService";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", Vary: "Cookie", "X-Content-Type-Options": "nosniff" };
export async function GET(request: NextRequest) {
  try {
    if (!await verificarAdministrador()) return NextResponse.json({ erro: "Acesso administrativo necessário." }, { status: 403, headers });
    const p: ParametrosGestao = {};
    for (const chave of ["inicio", "fim", "ambiente", "tipo"]) {
      const valores = request.nextUrl.searchParams.getAll(chave);
      p[chave] = valores.length > 1 ? valores : valores[0];
    }
    const filtro = filtrosPeriodo(p);
    const tipo = textoParametro(p, "tipo", 20) || "lancamentos";
    if (!["lancamentos", "produtos"].includes(tipo)) throw new FiltroGestaoError("Tipo de relatório inválido.");
    const relatorio = await consultarRelatorioGestao(filtro);
    return new NextResponse(exportarRelatorioGestao(relatorio, tipo), { headers: {
      ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="padua-${tipo}-${filtro.inicio}-${filtro.fim}.csv"`,
    } });
  } catch (e) {
    if (e instanceof FiltroGestaoError) return NextResponse.json({ erro: e.message }, { status: 400, headers });
    console.error("[GESTAO_ADMIN] Falha ao exportar relatório.");
    return NextResponse.json({ erro: "Não foi possível gerar o relatório. Tente novamente." }, { status: 503, headers });
  }
}
