import Link from "next/link";

export type PaginaMapa = "camara" | "senado" | "executivo" | "estados";

/** As partes de "Quem está no poder", por esfera: federal primeiro, depois os estados. */
const ESFERAS: { nome: string; paginas: { id: PaginaMapa; href: string; nome: string }[] }[] = [
  {
    nome: "Federal",
    paginas: [
      { id: "camara", href: "/mapa/camara/", nome: "Câmara" },
      { id: "senado", href: "/mapa/senado/", nome: "Senado" },
      { id: "executivo", href: "/mapa/executivo/", nome: "Poder Executivo" },
    ],
  },
  { nome: "Estadual", paginas: [{ id: "estados", href: "/mapa/estados/", nome: "Estados" }] },
];

/** Abas entre as páginas de "Quem está no poder"; a atual fica marcada. */
export default function NavMapa({ atual }: { atual: PaginaMapa }) {
  return (
    <nav className="abas-mapa" aria-label="Partes de Quem está no poder">
      <Link href="/mapa/" className="abas-mapa-inicio">
        Quem está no poder
      </Link>
      {ESFERAS.map((esfera) => (
        <span key={esfera.nome} className="abas-mapa-esfera">
          <span className="abas-mapa-rotulo">{esfera.nome}</span>
          {esfera.paginas.map((p) => (
            <Link key={p.id} href={p.href} data-ent={p.id} aria-current={p.id === atual ? "page" : undefined}>
              {p.nome}
            </Link>
          ))}
        </span>
      ))}
    </nav>
  );
}
