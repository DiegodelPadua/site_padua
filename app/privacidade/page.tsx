import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DocumentoPolitica from "../componentes/politicas/DocumentoPolitica";
import { politicaPrivacidade, situacaoPublicacaoPoliticas } from "../../src/politicas/documentos";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Política de Privacidade", alternates: { canonical: "https://paduaculture.com.br/privacidade" } };
export default async function PoliticaPage({ searchParams }: { searchParams: Promise<{ versao?: string | string[] }> }) {
  if (!situacaoPublicacaoPoliticas().publicadas) notFound();
  const { versao } = await searchParams;
  return <DocumentoPolitica documento={politicaPrivacidade} versaoSolicitada={typeof versao === "string" ? versao.slice(0, 64) : undefined} />;
}
