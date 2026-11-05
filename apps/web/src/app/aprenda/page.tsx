import type { Metadata } from "next";
import Link from "next/link";

import LegendaCores from "@/components/LegendaCores";
import { GRUPOS_APRENDA, formatarNumero, listarPaginas } from "@/lib/conteudo";
import { ORDEM_CLASSES } from "@/lib/entidades";

export const metadata: Metadata = { title: "Como funciona" };

export default function ComoFunciona() {
  const paginas = listarPaginas();
  return (
    <>
      <p className="rotulo">Como funciona</p>
      <h1>Como funciona a máquina política</h1>
      <p className="lede">
        O básico para entender quem faz o quê no Estado brasileiro, no país, no estado e na cidade,
        escrito para quem não é da área. Os nomes de quem ocupa cada cargo hoje ficam em{" "}
        <Link href="/mapa/">Quem está no poder</Link>.
      </p>
      {paginas.map((p) =>
        p.destaque ? (
          <Link key={p.slug} href={`/aprenda/${p.slug}/`} className={`cartao trilha-cartao destaque-trilha cor-${p.cor}`}>
            <span className="selo">Comece por aqui · o que você pode fazer</span>
            <h2>{p.titulo}</h2>
            <p>{p.resumo}</p>
            <span className="meta">{p.minutos} min de leitura</span>
          </Link>
        ) : null,
      )}
      {GRUPOS_APRENDA.map((grupo) => {
        const doGrupo = paginas.filter((p) => p.numero !== null && p.esfera === grupo.id);
        if (doGrupo.length === 0) return null;
        return (
          <section key={grupo.id} className="trilha-grupo">
            <header className="esfera-cabecalho">
              <h2>{grupo.titulo}</h2>
              {grupo.mapa && (
                <Link href={grupo.mapa} className="discreto">
                  Ver quem ocupa esses cargos →
                </Link>
              )}
            </header>
            <ol className="trilha">
              {doGrupo.map((p) => (
                <li key={p.slug}>
                  <Link href={`/aprenda/${p.slug}/`} className={`cartao trilha-cartao cor-${p.cor}`}>
                    <span className="trilha-num">{formatarNumero(p.numero!)}</span>
                    <h3>{p.titulo}</h3>
                    <p>{p.resumo}</p>
                    <span className="meta">{p.minutos} min de leitura</span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
      <LegendaCores
        classes={ORDEM_CLASSES}
        titulo="As cores do site: cada instituição tem sempre a mesma cor"
      />
    </>
  );
}
