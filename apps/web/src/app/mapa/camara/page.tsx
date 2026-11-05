import type { Metadata } from "next";
import Link from "next/link";

import MapaPoder from "@/components/MapaPoder";
import NavMapa from "@/components/NavMapa";
import { pessoasDaCasa } from "@/lib/mapa";

export const metadata: Metadata = {
  title: "Câmara dos Deputados · Quem está no poder",
  description: "Os 513 deputados federais por partido e por estado, com o perfil de cada um.",
};

export default function Camara() {
  const pessoas = pessoasDaCasa("camara");
  return (
    <>
      <NavMapa atual="camara" />
      <p className="rotulo">Poder Legislativo</p>
      <h1>Câmara dos Deputados</h1>
      <p className="lede">
        {pessoas.length} deputados federais representam a população. Cada estado elege um número
        proporcional ao tamanho da população, de 8 a 70. É aqui que a maioria das leis começa a
        tramitar. <Link href="/aprenda/">Entenda como</Link>.
      </p>
      <p className="discreto">
        Escolha seu estado para ver a bancada que você ajudou a eleger. Clique numa fatia da barra
        para filtrar um partido e numa pessoa para ver o perfil.
      </p>
      <MapaPoder casa="camara" pessoas={pessoas} />
    </>
  );
}
