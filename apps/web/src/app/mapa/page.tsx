import type { Metadata } from "next";
import Link from "next/link";

import { carregarExecutivo } from "@/lib/executivo";
import { type ResumoCasa, resumoCasa } from "@/lib/mapa";

export const metadata: Metadata = {
  title: "Mapa do poder",
  description: "Quem ocupa a Câmara dos Deputados, o Senado Federal e o governo federal.",
};

/** Miniatura da composição da Casa: só ilustra, a barra que filtra fica na página da Casa. */
function BarraResumo({ resumo }: { resumo: ResumoCasa }) {
  return (
    <span className="barra-resumo" aria-hidden="true">
      {resumo.partidos.map(({ sigla, total }) => (
        <span key={sigla} style={{ flexGrow: total }} />
      ))}
    </span>
  );
}

function maiores(resumo: ResumoCasa): string {
  return resumo.partidos
    .slice(0, 3)
    .map((p) => `${p.sigla} (${p.total})`)
    .join(", ");
}

export default function Mapa() {
  const camara = resumoCasa("camara");
  const senado = resumoCasa("senado");
  const executivo = carregarExecutivo();

  return (
    <>
      <p className="rotulo">Mapa do poder</p>
      <h1>Quem está no poder</h1>
      <p className="lede">
        O poder federal se divide entre quem faz as leis (o Congresso, com a Câmara e o Senado) e
        quem governa e executa (o Presidente e os ministérios). Escolha por onde começar. O
        Judiciário e os estados entram nas próximas etapas.
      </p>

      <div className="portas-mapa">
        <Link href="/mapa/camara/" className="porta" data-ent="camara">
          <span className="porta-rotulo">Legislativo · representa a população</span>
          <h3>Câmara dos Deputados</h3>
          <p className="porta-numero">
            <strong>{camara.total}</strong> deputados · {camara.partidos.length} partidos
          </p>
          <BarraResumo resumo={camara} />
          <p className="discreto">Maiores bancadas: {maiores(camara)}.</p>
          <span className="porta-ir">Ver deputados →</span>
        </Link>
        <Link href="/mapa/senado/" className="porta" data-ent="senado">
          <span className="porta-rotulo">Legislativo · representa os estados</span>
          <h3>Senado Federal</h3>
          <p className="porta-numero">
            <strong>{senado.total}</strong> senadores · {senado.partidos.length} partidos
          </p>
          <BarraResumo resumo={senado} />
          <p className="discreto">Três por estado. Maiores bancadas: {maiores(senado)}.</p>
          <span className="porta-ir">Ver senadores →</span>
        </Link>
        <Link href="/mapa/executivo/" className="porta" data-ent="executivo">
          <span className="porta-rotulo">Executivo · governa o país</span>
          <h3>Governo federal</h3>
          <p className="porta-numero">
            Presidência da República
            {executivo.ministerios.length > 0 && (
              <>
                {" "}
                · <strong>{executivo.ministerios.length}</strong> ministérios
              </>
            )}
          </p>
          <p className="discreto">Quem é o Presidente, quem chefia cada ministério e o que cada órgão faz.</p>
          <span className="porta-ir">Ver o governo →</span>
        </Link>
      </div>
    </>
  );
}
