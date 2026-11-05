import type { Metadata } from "next";
import Link from "next/link";

import MapaPoder from "@/components/MapaPoder";
import NavMapa from "@/components/NavMapa";
import { pessoasDaCasa } from "@/lib/mapa";

export const metadata: Metadata = {
  title: "Senado Federal · Quem está no poder",
  description: "Os 81 senadores, três por estado, por partido e por estado, com o perfil de cada um.",
};

export default function Senado() {
  const pessoas = pessoasDaCasa("senado");
  return (
    <>
      <NavMapa atual="senado" />
      <p className="rotulo">Poder Legislativo</p>
      <h1>Senado Federal</h1>
      <p className="lede">
        {pessoas.length} senadores representam os estados: três por estado e pelo Distrito Federal,
        com mandato de oito anos. O Senado revisa o que a Câmara aprova e aprova autoridades, como
        ministros do STF. <Link href="/aprenda/">Entenda como</Link>.
      </p>
      <p className="discreto">
        A lista começa agrupada por estado, para você achar os três senadores do seu. Troque para
        partido no botão acima da lista.
      </p>
      <MapaPoder casa="senado" pessoas={pessoas} agrupamentoInicial="uf" abrirAte={90} />
    </>
  );
}
