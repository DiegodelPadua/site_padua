"use client";
export default function AdminError({ reset }: { reset: () => void }) {
  return <main className="gestao"><h1>Não foi possível carregar o painel</h1><p>Confira a conexão e tente novamente. Se continuar, verifique os logs da hospedagem.</p><button className="botao" onClick={reset}>Tentar novamente</button></main>;
}
