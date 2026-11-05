import type { Metadata } from "next";
import Link from "next/link";

import { PROXIMOS_ESTADOS, listarEstados } from "@/lib/estado";

export const metadata: Metadata = {
  title: "Estados",
  description: "Governo, assembleia legislativa e bancada federal de cada estado.",
};

export default function Estados() {
  const estados = listarEstados();
  const prontos = new Set(estados.map((e) => e.uf));
  return (
    <>
      <p className="rotulo">Estados</p>
      <h1>Política nos estados</h1>
      <p className="lede">
        Quem governa cada estado, quem está na assembleia legislativa, como a bancada vota em
        Brasília e onde cobrar. Começamos pelo Rio de Janeiro; outros estados vêm a seguir.
      </p>
      <ul className="grade-estados">
        {estados.map((e) => (
          <li key={e.uf}>
            <Link href={`/estado/${e.slug}/`} className="cartao">
              <span className="meta">{e.uf}</span>
              <h2>{e.nome}</h2>
              <p>{e.resumo}</p>
            </Link>
          </li>
        ))}
        {PROXIMOS_ESTADOS.filter((e) => !prontos.has(e.uf)).map((e) => (
          <li key={e.uf}>
            <div className="cartao em-breve">
              <span className="meta">{e.uf}</span>
              <h2>{e.nome}</h2>
              <p>Em preparação.</p>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
