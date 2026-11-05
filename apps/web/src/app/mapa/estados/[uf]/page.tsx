import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { Alerj, BancadaFederal, CanaisEstado, EleicaoEstado, GovernoEstado, PonteAprenda, ResumoEstado } from "@/components/Estado";
import LegendaCores from "@/components/LegendaCores";
import NavMapa from "@/components/NavMapa";
import { buscarPagina, type Parte } from "@/lib/conteudo";
import { carregarBase } from "@/lib/dados";
import { buscarEstado, carregarCanais, carregarDadosEstado, listarEstados } from "@/lib/estado";
import { formatarData } from "@/lib/fontes";

interface Props {
  params: Promise<{ uf: string }>;
}

export function generateStaticParams() {
  return listarEstados().map((e) => ({ uf: e.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const estado = buscarEstado((await params).uf);
  return { title: estado && `${estado.nome} · Quem está no poder`, description: estado?.resumo };
}

export default async function PaginaEstado({ params }: Props) {
  const estado = buscarEstado((await params).uf);
  if (!estado) notFound();
  const dados = carregarDadosEstado(estado.uf);
  const bancada = carregarBase().parlamentares.filter((p) => p.uf === estado.uf);

  const componentes: Record<string, () => ReactNode> = {
    "resumo-estado": () => <ResumoEstado dados={dados} bancada={bancada} />,
    "governo-estado": () => <GovernoEstado dados={dados} />,
    alerj: () => <Alerj dados={dados} />,
    "eleicao-estado": () => <EleicaoEstado dados={dados} />,
    "bancada-federal": () => <BancadaFederal bancada={bancada} uf={estado.uf} />,
    "como-funciona-estado": () => <PonteAprenda pagina={buscarPagina("estados")} />,
    prefeituras: () => <PonteAprenda pagina={buscarPagina("prefeituras")} />,
    "canais-estado": () => <CanaisEstado orgaos={carregarCanais(estado.uf)} />,
  };

  const Partes = ({ partes }: { partes: Parte[] }) =>
    partes.map((p, i) =>
      "html" in p ? (
        // O HTML vem dos arquivos Markdown versionados em content/estados.
        <div key={i} className="rolagem" dangerouslySetInnerHTML={{ __html: p.html }} />
      ) : (
        <div key={i} className="componente">
          {componentes[p.componente]?.()}
        </div>
      ),
    );

  return (
    <article className="aprenda estado">
      <NavMapa atual="estados" />
      <header className="aprenda-topo">
        <p className="rotulo">
          <Link href="/mapa/estados/">Estados</Link> · {estado.uf}
        </p>
        <h1>{estado.nome}</h1>
        <p className="lede">{estado.resumo}</p>
        <p className="meta">
          {estado.revisadoEm && `Texto revisado em ${formatarData(estado.revisadoEm)}`}
          {estado.status === "rascunho" && (
            <>
              {" "}
              <span className="selo rascunho">rascunho em revisão</span>
            </>
          )}
        </p>
      </header>

      <div className="aprenda-corpo">
        <aside className="sumario">
          <nav aria-label="Nesta página">
            <span className="legenda-titulo">Nesta página</span>
            <ol>
              {estado.secoes.map((s) => (
                <li key={s.id} className={s.classe ? `ent-borda ent-${s.classe}` : undefined}>
                  <a href={`#${s.id}`} dangerouslySetInnerHTML={{ __html: s.titulo }} />
                </li>
              ))}
            </ol>
          </nav>
          <LegendaCores classes={estado.classes} />
        </aside>

        <div className="texto">
          <Partes partes={estado.introducao} />
          {estado.secoes.map((s) => (
            <section key={s.id} id={s.id} className={`bloco${s.classe ? ` ent-borda ent-${s.classe}` : ""}`}>
              <h2 dangerouslySetInnerHTML={{ __html: s.titulo }} />
              <Partes partes={s.partes} />
            </section>
          ))}
        </div>
      </div>
    </article>
  );
}
