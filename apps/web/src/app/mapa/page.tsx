import type { Metadata } from "next";

import GovernoFederal from "@/components/GovernoFederal";
import MapaPoder from "@/components/MapaPoder";
import { carregarBase } from "@/lib/dados";
import { carregarExecutivo } from "@/lib/executivo";

export const metadata: Metadata = {
  title: "Mapa do poder",
  description:
    "Deputados federais e senadores por Casa e partido, e a estrutura do governo federal.",
};

export default function Mapa() {
  // Só os campos que o mapa usa vão para o navegador.
  const pessoas = carregarBase().parlamentares.map((p) => ({
    fonte: p.fonte,
    id_externo: p.id_externo,
    nome_publico: p.nome_publico,
    nome_civil: p.nome_civil,
    partido: p.partido,
    uf: p.uf,
    slugSite: p.slugSite,
    url_foto: p.url_foto,
  }));

  return (
    <>
      <p className="rotulo">Mapa do poder</p>
      <h1>Quem está no poder</h1>
      <p className="lede">
        O Congresso Nacional, com cada deputado e senador, e a estrutura do governo federal. O
        Judiciário e os estados entram nas próximas etapas.
      </p>
      <nav className="indice" aria-label="Nesta página">
        <a href="#congresso">Congresso Nacional</a> · <a href="#governo">Governo federal</a>
      </nav>

      <h2 id="congresso">Congresso Nacional (Poder Legislativo)</h2>
      <p className="discreto">
        A barra mostra quantas cadeiras cada partido tem; clique numa fatia para filtrar. Abra um
        partido para ver seus parlamentares e clique numa pessoa para ver o perfil.
      </p>
      <MapaPoder pessoas={pessoas} />

      <h2 id="governo">Governo federal (Poder Executivo)</h2>
      <GovernoFederal base={carregarExecutivo()} />
    </>
  );
}
