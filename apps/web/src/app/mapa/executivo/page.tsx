import type { Metadata } from "next";
import Link from "next/link";

import GovernoFederal from "@/components/GovernoFederal";
import NavMapa from "@/components/NavMapa";
import { carregarExecutivo } from "@/lib/executivo";

export const metadata: Metadata = {
  title: "Poder Executivo · Quem está no poder",
  description:
    "Presidente, vice e todos os ministros do governo federal, com o que cada área faz e links para os sites oficiais.",
};

export default function Executivo() {
  return (
    <>
      <NavMapa atual="executivo" />
      <p className="rotulo">Poder Executivo</p>
      <h1>Governo federal</h1>
      <p className="lede">
        Quem governa o país, como o Executivo funciona e quem comanda cada ministério. Para ver como
        ele se equilibra com o Congresso e o Judiciário, leia{" "}
        <Link href="/aprenda/tres-poderes/">os três poderes</Link>.
      </p>
      <GovernoFederal base={carregarExecutivo()} />
    </>
  );
}
