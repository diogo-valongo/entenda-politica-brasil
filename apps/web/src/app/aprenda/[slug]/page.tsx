import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import CalendarioPolitico from "@/components/CalendarioPolitico";
import CanaisContato from "@/components/CanaisContato";
import FluxoTramitacao from "@/components/FluxoTramitacao";
import FreiosContrapesos from "@/components/FreiosContrapesos";
import LegendaCores from "@/components/LegendaCores";
import ModeloMensagem from "@/components/ModeloMensagem";
import MotivosTransparencia from "@/components/MotivosTransparencia";
import PautaPlenario from "@/components/PautaPlenario";
import QuemResolve from "@/components/QuemResolve";
import { buscarPagina, formatarNumero, listarPaginas, type Parte } from "@/lib/conteudo";
import { formatarData } from "@/lib/fontes";
import { carregarPauta } from "@/lib/pauta";

interface Props {
  params: Promise<{ slug: string }>;
}

const COMPONENTES: Record<string, () => ReactNode> = {
  "fluxo-tramitacao": () => <FluxoTramitacao />,
  "freios-contrapesos": () => <FreiosContrapesos />,
  "modelo-mensagem": () => <ModeloMensagem />,
  "canais-contato": () => <CanaisContato />,
  "motivos-transparencia": () => <MotivosTransparencia />,
  "calendario-politico": () => <CalendarioPolitico hojeBuild={new Date().toISOString().slice(0, 10)} />,
  "quem-resolve": () => <QuemResolve />,
  "pauta-plenario": () => {
    const { sessoes, coletadoEm } = carregarPauta();
    return <PautaPlenario sessoes={sessoes} coletadoEm={coletadoEm} hojeBuild={new Date().toISOString().slice(0, 10)} />;
  },
};

export function generateStaticParams() {
  return listarPaginas().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const pagina = buscarPagina((await params).slug);
  return { title: pagina?.titulo, description: pagina?.resumo };
}

function Partes({ partes }: { partes: Parte[] }) {
  return partes.map((p, i) =>
    "html" in p ? (
      // O HTML vem dos arquivos Markdown versionados em content/aprenda.
      <div key={i} className="rolagem" dangerouslySetInnerHTML={{ __html: p.html }} />
    ) : (
      <div key={i} className="componente">
        {COMPONENTES[p.componente]?.()}
      </div>
    ),
  );
}

export default async function PaginaAprenda({ params }: Props) {
  const pagina = buscarPagina((await params).slug);
  if (!pagina) notFound();
  const paginas = listarPaginas();
  const i = paginas.findIndex((p) => p.slug === pagina.slug);
  const anterior = paginas[i - 1];
  const proxima = paginas[i + 1];

  return (
    <article className="aprenda">
      <header className="aprenda-topo">
        <p className="rotulo">
          <Link href="/aprenda/">Como funciona</Link> ·{" "}
          {pagina.numero === null ? "Comece por aqui" : formatarNumero(pagina.numero)}
        </p>
        <h1>{pagina.titulo}</h1>
        <p className="lede">{pagina.resumo}</p>
        <p className="meta">
          {pagina.minutos} min de leitura
          {pagina.revisadoEm && ` · revisado em ${formatarData(pagina.revisadoEm)}`}
          {pagina.status === "rascunho" && (
            <>
              {" "}
              <span className="selo rascunho">rascunho em revisão</span>
            </>
          )}
        </p>
      </header>

      <div className="aprenda-corpo">
        <aside className="sumario">
          {pagina.secoes.length >= 3 && (
            <nav aria-label="Nesta página">
              <span className="legenda-titulo">Nesta página</span>
              <ol>
                {pagina.secoes.map((s) => (
                  <li key={s.id} className={s.classe ? `ent-borda ent-${s.classe}` : undefined}>
                    <a href={`#${s.id}`} dangerouslySetInnerHTML={{ __html: s.titulo }} />
                  </li>
                ))}
              </ol>
            </nav>
          )}
          <LegendaCores classes={pagina.classes} />
        </aside>

        <div className="texto">
          <Partes partes={pagina.introducao} />
          {pagina.secoes.map((s) => (
            <section
              key={s.id}
              id={s.id}
              className={`bloco${s.numero ? " numerado" : ""}${s.classe ? ` ent-borda ent-${s.classe}` : ""}`}
            >
              <h2>
                {s.numero && <span className="bloco-num">{s.numero}</span>}
                <span dangerouslySetInnerHTML={{ __html: s.titulo }} />
              </h2>
              <Partes partes={s.partes} />
            </section>
          ))}
        </div>
      </div>

      <nav className="aprenda-navegacao" aria-label="Outras páginas de Como funciona">
        {anterior ? (
          <Link href={`/aprenda/${anterior.slug}/`} className="cartao">
            <span className="meta">← Anterior</span>
            <strong>{anterior.titulo}</strong>
          </Link>
        ) : (
          <span />
        )}
        {proxima && (
          <Link href={`/aprenda/${proxima.slug}/`} className="cartao proxima">
            <span className="meta">Próxima →</span>
            <strong>{proxima.titulo}</strong>
          </Link>
        )}
      </nav>
    </article>
  );
}
