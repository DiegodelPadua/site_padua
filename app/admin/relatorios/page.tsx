import RelatorioGestao from "../_components/Relatorio";
import type { ParametrosGestao } from "../../../src/services/gestaoAdminFiltros";
export const dynamic = "force-dynamic";
export default function RelatoriosPage({ searchParams }: { searchParams: Promise<ParametrosGestao> }) {
  return <RelatorioGestao searchParams={searchParams} financeiro={false} />;
}
