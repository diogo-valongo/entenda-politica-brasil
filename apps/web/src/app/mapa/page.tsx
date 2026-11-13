import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import VejaPoliticometro from "@/components/VejaPoliticometro";
import { PROXIMOS_ESTADOS, listarEstados } from "@/lib/estado";
import { carregarExecutivo } from "@/lib/executivo";
import { type ResumoCasa, resumoCasa } from "@/lib/mapa";

export const metadata: Metadata = {
  title: "Quem está no poder",
  description: "Quem ocupa a Câmara dos Deputados, o Senado Federal, o governo federal e o governo e a assembleia de cada estado.",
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

/** Título de cada esfera, com o atalho para o texto que explica como ela funciona. */
function CabecalhoEsfera({ titulo, aprenda, children }: { titulo: string; aprenda: string; children: ReactNode }) {
  return (
    <header className="esfera-cabecalho">
      <h2>{titulo}</h2>
      <p className="discreto">
        {children} <Link href={aprenda}>Entenda como funciona →</Link>
      </p>
    </header>
  );
}

export default function Mapa() {
  const camara = resumoCasa("camara");
  const senado = resumoCasa("senado");
  const executivo = carregarExecutivo();
  const estados = listarEstados();
  const prontos = new Set(estados.map((e) => e.uf));

  return (
    <>
      <p className="rotulo">Quem está no poder</p>
      <h1>Quem ocupa cada cargo</h1>
      <p className="lede">
        As pessoas que fazem as leis, governam e decidem hoje, separadas por esfera: o país, os
        estados e as cidades. Para entender o que cada cargo faz, veja{" "}
        <Link href="/aprenda/">Como funciona</Link>.
      </p>

      <CabecalhoEsfera titulo="Federal" aprenda="/aprenda/tres-poderes/">
        O Congresso (Câmara e Senado) faz as leis do país; o Presidente e os ministérios governam.
      </CabecalhoEsfera>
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

      <CabecalhoEsfera titulo="Estadual" aprenda="/aprenda/estados/">
        Cada estado tem governador, assembleia legislativa e tribunal de justiça próprios.
      </CabecalhoEsfera>
      <div className="portas-mapa">
        {estados.map((e) => (
          <Link key={e.uf} href={`/mapa/estados/${e.slug}/`} className="porta" data-ent="estado">
            <span className="porta-rotulo">Estado · {e.uf}</span>
            <h3>{e.nome}</h3>
            <p className="discreto">{e.resumo}</p>
            <span className="porta-ir">Ver o estado →</span>
          </Link>
        ))}
        {PROXIMOS_ESTADOS.filter((e) => !prontos.has(e.uf)).map((e) => (
          <div key={e.uf} className="porta em-breve">
            <span className="porta-rotulo">Estado · {e.uf}</span>
            <h3>{e.nome}</h3>
            <p className="discreto">Em preparação.</p>
          </div>
        ))}
      </div>
      <VejaPoliticometro>
        Por enquanto só o Rio de Janeiro está completo aqui. O Politicômetro já mostra governadores,
        deputados estaduais e senadores dos 27 estados, com dados oficiais e a fonte de cada
        número.
      </VejaPoliticometro>

      <CabecalhoEsfera titulo="Municipal" aprenda="/aprenda/prefeituras/">
        Prefeitos e vereadores dos mais de 5.500 municípios ainda não estão no site. Enquanto isso,
        o guia explica o que é com a prefeitura e como cobrar.
      </CabecalhoEsfera>
      <VejaPoliticometro rotulo="Procurar a sua cidade">
        Para saber quem é o prefeito e quem são os vereadores da sua cidade, o Politicômetro
        permite buscar por município.
      </VejaPoliticometro>
    </>
  );
}
