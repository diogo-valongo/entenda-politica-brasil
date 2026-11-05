"use client";

import Link from "next/link";
import { useState } from "react";

import { FORMATOS, OBJETIVOS, ORDEM_OBJETIVOS, filtrarCanais, linkTelefone, type Canal, type Objetivo } from "@/lib/canais";

function LinkCanal({ c }: { c: Canal }) {
  if (!c.url) return null;
  const texto = c.rotuloUrl ?? c.url.replace(/^https:\/\/(www\d*\.)?/, "").replace(/\/$/, "");
  if (c.url.startsWith("/")) {
    return (
      <Link className="canal-link" href={c.url}>
        {texto} →
      </Link>
    );
  }
  return (
    <a className="canal-link" href={c.url} target="_blank" rel="noopener noreferrer">
      {texto} ↗
    </a>
  );
}

/** Lista dos canais oficiais por órgão, com filtro pelo que a pessoa quer fazer. */
export default function CanaisContato() {
  const [objetivo, setObjetivo] = useState<Objetivo | null>(null);
  const orgaos = filtrarCanais(objetivo);

  return (
    <figure className="canais">
      <fieldset className="canais-filtro">
        <legend>O que você quer fazer?</legend>
        <div className="chips">
          <button type="button" className="chip" aria-pressed={objetivo === null} onClick={() => setObjetivo(null)}>
            Ver todos
          </button>
          {ORDEM_OBJETIVOS.map((o) => (
            <button
              key={o}
              type="button"
              className="chip"
              aria-pressed={objetivo === o}
              title={OBJETIVOS[o].descricao}
              onClick={() => setObjetivo(objetivo === o ? null : o)}
            >
              {OBJETIVOS[o].rotulo}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="canais-orgaos" aria-live="polite">
        {orgaos.map((org) => (
          <section key={org.id} className={`canais-orgao ent-${org.classe}`} aria-labelledby={`canal-${org.id}`}>
            <header>
              <h3 id={`canal-${org.id}`}>{org.nome}</h3>
              <p>{org.quando}</p>
            </header>
            <ul>
              {org.canais.map((c) => (
                <li key={c.nome} className="canal">
                  <div className="canal-cabeca">
                    <strong>{c.nome}</strong>
                    <span className="canal-formato">{FORMATOS[c.formato]}</span>
                    {c.govbr && (
                      <span className="canal-formato" title="Precisa entrar com a conta gov.br">
                        conta gov.br
                      </span>
                    )}
                  </div>
                  <p className="canal-serve">{c.serve}</p>
                  <p className="canal-como">{c.como}</p>
                  {(c.url || c.telefone) && (
                    <p className="canal-acoes">
                      {c.telefone && (
                        <a className="canal-telefone" href={linkTelefone(c.telefone)}>
                          ☎ {c.telefone}
                        </a>
                      )}
                      <LinkCanal c={c} />
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <figcaption className="discreto">
        Endereços e telefones divulgados pelos próprios órgãos, conferidos em novembro de 2026. Todos os canais são
        gratuitos.
      </figcaption>
    </figure>
  );
}
