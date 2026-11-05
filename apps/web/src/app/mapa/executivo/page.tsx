import type { Metadata } from "next";

import GovernoFederal from "@/components/GovernoFederal";
import NavMapa from "@/components/NavMapa";
import { carregarExecutivo } from "@/lib/executivo";

export const metadata: Metadata = {
  title: "Poder Executivo · Mapa do poder",
  description: "A Presidência da República, os órgãos ligados a ela e os ministérios do governo federal.",
};

export default function Executivo() {
  return (
    <>
      <NavMapa atual="executivo" />
      <p className="rotulo">Poder Executivo</p>
      <h1>Governo federal</h1>
      <GovernoFederal base={carregarExecutivo()} />
    </>
  );
}
