import type { Metadata } from "next";
import Link from "next/link";

import { listarPaginas } from "@/lib/conteudo";

export const metadata: Metadata = { title: "Aprenda" };

export default function Aprenda() {
  const paginas = listarPaginas();
  return (
    <>
      <p className="rotulo">Aprenda</p>
      <h1>Como funciona a máquina política</h1>
      <p className="lede">
        O básico para entender quem faz o quê no Estado brasileiro, escrito para quem não é da área.
      </p>
      <div className="grade">
        {paginas.map((p) => (
          <Link key={p.slug} href={`/aprenda/${p.slug}/`} className="cartao">
            <h2>{p.titulo}</h2>
            <p>{p.resumo}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
