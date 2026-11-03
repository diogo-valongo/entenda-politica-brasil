import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { apoioAtivo, carregarApoio } from "@/lib/apoie";
import { carregarBase } from "@/lib/dados";
import { formatarDataHora } from "@/lib/fontes";

import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Entenda Política Brasil", template: "%s · Entenda Política Brasil" },
  description:
    "Como funciona a máquina política brasileira, quem ocupa cada cargo e o que está sendo decidido, com fonte oficial.",
};

export default function Layout({ children }: { children: ReactNode }) {
  const base = carregarBase();
  const datas = Object.values(base.meta)
    .map((m) => m?.coletado_em)
    .filter((d): d is string => Boolean(d))
    .sort();

  return (
    <html lang="pt-BR">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700&family=IBM+Plex+Mono:wght@400;500&family=Source+Sans+3:wght@400;600;700&display=swap"
        />
      </head>
      <body>
        <header className="topo">
          <div className="container">
            <Link href="/" className="marca">
              Entenda <span>Política</span> Brasil
            </Link>
            <nav className="nav" aria-label="Seções">
              <Link href="/aprenda/">Aprenda</Link>
              <Link href="/mapa/">Mapa do poder</Link>
              <Link href="/estado/">Estados</Link>
              <Link href="/projetos/">Projetos</Link>
              <Link href="/metodologia/">Metodologia</Link>
            </nav>
          </div>
        </header>
        {base.exemplo && (
          <div className="aviso" role="note">
            <div className="container">
              <strong>Dados de exemplo.</strong> Esta versão foi gerada sem a coleta oficial. Os
              nomes e partidos abaixo são fictícios.
            </div>
          </div>
        )}
        <main className="container">{children}</main>
        <footer className="rodape">
          <div className="container">
            <span>
              Dados abertos oficiais do Congresso Nacional e do governo federal.
              {datas.length > 0 && ` Última coleta: ${formatarDataHora(datas[datas.length - 1])}.`}
            </span>
            <span>
              Encontrou um erro? Veja como pedir correção na{" "}
              <Link href="/metodologia/#correcao">metodologia</Link>.
            </span>
            {apoioAtivo(carregarApoio()) && (
              <span className="apoio">
                Feito por uma pessoa, sem ligação com partido. Se o site te ajudou,{" "}
                <Link href="/apoie/">dá para apoiar</Link>.
              </span>
            )}
          </div>
        </footer>
      </body>
    </html>
  );
}
