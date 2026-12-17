import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DocumentoPolitica from "../componentes/politicas/DocumentoPolitica";
import { termosUso, situacaoPublicacaoPoliticas } from "../../src/politicas/documentos";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Termos de Uso", alternates: { canonical: "https://paduaculture.com.br/termos" } };
export default async function PoliticaPage({ searchParams }: { searchParams: Promise<{ versao?: string | string[] }> }) {
  if (!situacaoPublicacaoPoliticas().publicadas) notFound();
  const { versao } = await searchParams;
  return <DocumentoPolitica documento={termosUso} versaoSolicitada={typeof versao === "string" ? versao.slice(0, 64) : undefined} />;
}
