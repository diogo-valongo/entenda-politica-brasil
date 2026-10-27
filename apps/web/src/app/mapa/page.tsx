import type { Metadata } from "next";

import MapaPoder from "@/components/MapaPoder";
import { carregarBase } from "@/lib/dados";

export const metadata: Metadata = {
  title: "Mapa do poder",
  description: "Deputados federais e senadores organizados por Casa e partido, com filtros.",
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
  }));

  return (
    <>
      <p className="rotulo">Mapa do poder</p>
      <h1>Quem está no Congresso</h1>
      <p className="lede">
        Clique em um partido para ver seus parlamentares e em uma pessoa para abrir o perfil. O
        governo federal, o Judiciário e os estados entram nas próximas etapas.
      </p>
      <MapaPoder pessoas={pessoas} />
    </>
  );
}
