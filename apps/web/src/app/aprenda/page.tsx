import type { Metadata } from "next";
import Link from "next/link";

import LegendaCores from "@/components/LegendaCores";
import { listarPaginas } from "@/lib/conteudo";
import { ORDEM_CLASSES } from "@/lib/entidades";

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
      {paginas.map((p, i) =>
        p.destaque ? (
          <Link key={p.slug} href={`/aprenda/${p.slug}/`} className={`cartao trilha-cartao destaque-trilha cor-${p.cor}`}>
            <span className="selo">Comece por aqui · o que você pode fazer</span>
            <h2>{p.titulo}</h2>
            <p>{p.resumo}</p>
            <span className="meta">
              {String(i + 1).padStart(2, "0")} · {p.minutos} min de leitura
            </span>
          </Link>
        ) : null,
      )}
      <ol className="trilha">
        {paginas.map((p, i) =>
          p.destaque ? null : (
            <li key={p.slug}>
              <Link href={`/aprenda/${p.slug}/`} className={`cartao trilha-cartao cor-${p.cor}`}>
                <span className="trilha-num">{String(i + 1).padStart(2, "0")}</span>
                <h2>{p.titulo}</h2>
                <p>{p.resumo}</p>
                <span className="meta">{p.minutos} min de leitura</span>
              </Link>
            </li>
          ),
        )}
      </ol>
      <LegendaCores
        classes={ORDEM_CLASSES}
        titulo="As cores do site: cada instituição tem sempre a mesma cor"
      />
    </>
  );
}
