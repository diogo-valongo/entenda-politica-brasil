import type { Metadata } from "next";

import { carregarBase } from "@/lib/dados";
import { formatarDataHora } from "@/lib/fontes";
import type { Casa } from "@/lib/tipos";

export const metadata: Metadata = { title: "Metodologia" };

const FONTES: { casa: Casa; nome: string; doc: string }[] = [
  {
    casa: "camara",
    nome: "API de Dados Abertos da Câmara dos Deputados",
    doc: "https://dadosabertos.camara.leg.br/swagger/api.html",
  },
  {
    casa: "senado",
    nome: "Dados Abertos do Senado Federal",
    doc: "https://legis.senado.leg.br/dadosabertos/docs/",
  },
];

export default function Metodologia() {
  const { meta } = carregarBase();
  return (
    <div className="texto">
      <p className="rotulo">Metodologia</p>
      <h1>De onde vêm os dados</h1>
      <p className="lede">
        O site só publica o que um órgão público registrou, com o link para a fonte e a data da
        coleta. Nenhum dado é digitado à mão.
      </p>

      <h2>Fontes em uso</h2>
      <ul>
        {FONTES.map((f) => (
          <li key={f.casa}>
            <a href={f.doc}>{f.nome}</a>
            {meta[f.casa]?.coletado_em
              ? `: coletado em ${formatarDataHora(meta[f.casa]!.coletado_em!)}.`
              : ": ainda sem coleta nesta versão do site."}
          </li>
        ))}
      </ul>

      <h2>Como os dados chegam aqui</h2>
      <ol>
        <li>Uma rotina diária consulta as APIs oficiais.</li>
        <li>Cada resposta original é guardada com data e uma impressão digital (hash SHA-256).</li>
        <li>
          Antes de publicar, testes de sanidade conferem, por exemplo, se vieram entre 500 e 520
          deputados e se todos os 27 estados estão representados. Se algo falhar, a atualização é
          suspensa e o site continua com a versão anterior.
        </li>
        <li>O site é gerado de novo a partir dos dados aprovados.</li>
      </ol>

      <h2>O que o site não publica</h2>
      <ul>
        <li>Relações amorosas e outros aspectos da vida privada.</li>
        <li>Acusações sem documento oficial. Processos só entram com revisão humana e com o status exato.</li>
        <li>Opiniões apresentadas como fato. Avaliações, quando existirem, terão metodologia própria.</li>
      </ul>

      <h2 id="correcao">Correções e direito de resposta</h2>
      <p>
        Se um dado estiver errado ou desatualizado, abra um pedido no{" "}
        <a href="https://github.com/diogo-valongo/entenda-politica-brasil/issues">
          repositório do projeto
        </a>{" "}
        com o link da página e da fonte oficial correta. Quando o erro estiver na fonte, indicamos
        isso na página e avisamos o órgão responsável.
      </p>
    </div>
  );
}
