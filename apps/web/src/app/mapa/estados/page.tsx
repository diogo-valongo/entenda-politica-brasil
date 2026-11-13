import type { Metadata } from "next";
import Link from "next/link";

import NavMapa from "@/components/NavMapa";
import VejaPoliticometro from "@/components/VejaPoliticometro";
import { PROXIMOS_ESTADOS, listarEstados } from "@/lib/estado";

export const metadata: Metadata = {
  title: "Estados · Quem está no poder",
  description: "Quem governa cada estado, quem está na assembleia legislativa e onde cobrar.",
};

export default function Estados() {
  const estados = listarEstados();
  const prontos = new Set(estados.map((e) => e.uf));
  return (
    <>
      <NavMapa atual="estados" />
      <p className="rotulo">Esfera estadual</p>
      <h1>Quem está no poder nos estados</h1>
      <p className="lede">
        Quem governa cada estado, quem está na assembleia legislativa, quem foi eleito e onde
        cobrar. Começamos pelo Rio de Janeiro; outros estados vêm a seguir. Para entender o que
        faz um governador ou um deputado estadual, veja{" "}
        <Link href="/aprenda/estados/">Como funciona um estado</Link>.
      </p>
      <ul className="grade-estados">
        {estados.map((e) => (
          <li key={e.uf}>
            <Link href={`/mapa/estados/${e.slug}/`} className="cartao">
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
      <VejaPoliticometro rotulo="Procurar o seu estado">
        O seu estado ainda não está aqui? O Politicômetro já mostra quem ocupa os cargos nos 27
        estados, com dados oficiais e a fonte de cada número.
      </VejaPoliticometro>
    </>
  );
}
