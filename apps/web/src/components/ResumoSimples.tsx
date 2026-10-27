import Link from "next/link";

import IconeResumo from "@/components/IconeResumo";
import { formatarData } from "@/lib/fontes";
import type { ResumoProjeto } from "@/lib/tipos";

/** O resumo em linguagem simples, recolhido por padrão e sempre com o aviso de que foi gerado por IA. */
export default function ResumoSimples({
  resumo,
  fichaOficial,
}: {
  resumo: ResumoProjeto;
  fichaOficial: string | null;
}) {
  return (
    <details className="resumo-simples">
      <summary>
        <IconeResumo />
        <span>Entender em palavras simples</span>
        <span className="meta">resumo feito por IA</span>
      </summary>
      <p className="resumo-frase">{resumo.em_uma_frase}</p>

      <h3>O que muda</h3>
      <ul>
        {resumo.o_que_muda.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      <h3>Quem é afetado</h3>
      <p>{resumo.quem_e_afetado}</p>

      {resumo.termos.length > 0 && (
        <>
          <h3>Palavras difíceis</h3>
          <dl className="termos">
            {resumo.termos.map((t) => (
              <div key={t.termo}>
                <dt>{t.termo}</dt>
                <dd>{t.explicacao}</dd>
              </div>
            ))}
          </dl>
        </>
      )}

      <p className="resumo-aviso">
        <strong>Resumo gerado por inteligência artificial</strong> em {formatarData(resumo.gerado_em)}
        {resumo.base === "texto_integral"
          ? ", a partir do texto integral apresentado (mudanças feitas depois na tramitação podem não estar aqui)."
          : ", só a partir da ementa oficial."}{" "}
        Pode conter erros: vale sempre o texto oficial
        {fichaOficial ? (
          <>
            {" "}
            (<a href={fichaOficial}>ficha oficial</a>)
          </>
        ) : null}
        . <Link href="/metodologia/#resumos">Como fazemos os resumos</Link>.
      </p>
    </details>
  );
}
