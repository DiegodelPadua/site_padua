import Link from "next/link";

export default function NotFound() {
  return (
    <main style={{ maxWidth: 720, margin: "80px auto", padding: "0 24px" }}>
      <p>PÁDUA CULTURE</p>
      <h1>Página não encontrada.</h1>
      <p>A peça ou página que você procura não está disponível neste endereço.</p>
      <Link href="/">VOLTAR PARA A LOJA</Link>
    </main>
  );
}
