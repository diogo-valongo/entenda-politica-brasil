import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { buscarPagina, listarPaginas } from "@/lib/conteudo";

interface Props {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return listarPaginas().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const pagina = buscarPagina((await params).slug);
  return { title: pagina?.titulo, description: pagina?.resumo };
}

export default async function PaginaAprenda({ params }: Props) {
  const pagina = buscarPagina((await params).slug);
  if (!pagina) notFound();
  return (
    <article>
      <p className="rotulo">
        <Link href="/aprenda/">Aprenda</Link>
      </p>
      <h1>{pagina.titulo}</h1>
      {pagina.status === "rascunho" && (
        <p>
          <span className="selo rascunho">rascunho em revisão</span>
        </p>
      )}
      {/* O HTML vem dos arquivos Markdown versionados em content/aprenda. */}
      <div className="texto rolagem" dangerouslySetInnerHTML={{ __html: pagina.html }} />
    </article>
  );
}
