"use client";

import { useState } from "react";

import { ESFERAS, PROBLEMAS, type Esfera } from "@/lib/quem-resolve";

const ORDEM: Esfera[] = ["municipio", "estado", "uniao"];

/** Escolha um problema do dia a dia e veja que esfera de governo resolve e por onde começar. */
export default function QuemResolve() {
  const [atual, setAtual] = useState(PROBLEMAS[0].id);
  const problema = PROBLEMAS.find((p) => p.id === atual) ?? PROBLEMAS[0];

  return (
    <figure className="quem-resolve">
      <ul className="quem-lista">
        {PROBLEMAS.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              className={`quem-botao esfera-${p.esfera}`}
              aria-pressed={p.id === atual}
              onClick={() => setAtual(p.id)}
            >
              {p.titulo}
            </button>
          </li>
        ))}
      </ul>

      <div className={`quem-resposta esfera-${problema.esfera}`} aria-live="polite">
        <ol className="quem-esferas" aria-label="Esferas de governo">
          {ORDEM.map((e) => (
            <li key={e} className={`esfera-${e}${e === problema.esfera ? " ativa" : ""}`}>
              <strong>{ESFERAS[e].nome}</strong>
              <small>{ESFERAS[e].quem}</small>
            </li>
          ))}
        </ol>
        <p>
          <strong>{problema.titulo}:</strong> em geral é com {problema.esfera === "uniao" ? "a" : "o"}{" "}
          {ESFERAS[problema.esfera].nome}. {problema.onde}
        </p>
        {problema.obs && <p className="quem-obs">{problema.obs}</p>}
      </div>
    </figure>
  );
}
