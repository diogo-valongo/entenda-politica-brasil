import Link from "next/link";

export type PaginaMapa = "camara" | "senado" | "executivo";

const PAGINAS: { id: PaginaMapa; href: string; nome: string }[] = [
  { id: "camara", href: "/mapa/camara/", nome: "Câmara" },
  { id: "senado", href: "/mapa/senado/", nome: "Senado" },
  { id: "executivo", href: "/mapa/executivo/", nome: "Poder Executivo" },
];

/** Abas entre as páginas do mapa do poder; a atual fica marcada. */
export default function NavMapa({ atual }: { atual: PaginaMapa }) {
  return (
    <nav className="abas-mapa" aria-label="Partes do mapa do poder">
      <Link href="/mapa/" className="abas-mapa-inicio">
        Mapa do poder
      </Link>
      {PAGINAS.map((p) => (
        <Link key={p.id} href={p.href} data-ent={p.id} aria-current={p.id === atual ? "page" : undefined}>
          {p.nome}
        </Link>
      ))}
    </nav>
  );
}
