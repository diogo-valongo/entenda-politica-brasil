import Link from "next/link";

import { carregarBase } from "@/lib/dados";

export default function Inicio() {
  const { parlamentares } = carregarBase();
  const deputados = parlamentares.filter((p) => p.fonte === "camara").length;
  const senadores = parlamentares.filter((p) => p.fonte === "senado").length;
  const partidos = new Set(parlamentares.map((p) => p.partido ?? "")).size;

  return (
    <>
      <p className="rotulo">Política com fonte oficial</p>
      <h1>Entenda quem decide e como</h1>
      <p className="lede">
        Como funciona a máquina política brasileira, quem ocupa cada cargo e o que está sendo
        decidido. Todo dado aqui leva o link para a fonte oficial e a data em que foi coletado.
      </p>

      <div className="grade">
        <Link href="/aprenda/" className="cartao">
          <h2>Como funciona</h2>
          <p>Os três poderes no país, no estado e na cidade, o caminho de uma lei, como cobrar seus representantes e o calendário das decisões públicas.</p>
        </Link>
        <Link href="/mapa/" className="cartao">
          <h2>Quem está no poder</h2>
          <p>
            {deputados} deputados, {senadores} senadores de {partidos} partidos e o governo
            federal, e o governo e a assembleia de cada estado. Encontre quem representa você.
          </p>
        </Link>
        <Link href="/projetos/" className="cartao">
          <h2>Projetos</h2>
          <p>PECs, leis e orçamento votados no Congresso, com quem apoiou e quem se opôs.</p>
        </Link>
        <Link href="/metodologia/" className="cartao">
          <h2>Metodologia</h2>
          <p>De onde vêm os dados, com que frequência são atualizados e como pedir correção.</p>
        </Link>
      </div>

      <h2>Em construção</h2>
      <p className="discreto">
        Próximas etapas: propostas ainda não votadas, gastos da cota parlamentar, histórico de candidaturas e patrimônio (TSE), mais estados, começando por Minas Gerais, São Paulo e Pernambuco.
      </p>
    </>
  );
}
