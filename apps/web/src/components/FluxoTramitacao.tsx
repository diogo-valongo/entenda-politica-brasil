"use client";

import { useState } from "react";

import { CLASSES } from "@/lib/entidades";
import { classeOnde, FLUXOS, nomeOnde, textoPorCasa, type Casa } from "@/lib/tramitacao";

/** Diagrama do caminho de cada tipo de proposição, etapa por etapa, com as saídas de cada uma. */
export default function FluxoTramitacao() {
  const [sigla, setSigla] = useState(FLUXOS[0].sigla);
  const [origem, setOrigem] = useState<Casa>("camara");
  const [aberta, setAberta] = useState(0);

  const fluxo = FLUXOS.find((f) => f.sigla === sigla) ?? FLUXOS[0];
  const casa = fluxo.escolheOrigem ? origem : "camara";
  const total = fluxo.etapas.length;

  function trocarTipo(nova: string) {
    setSigla(nova);
    setAberta(0);
  }

  return (
    <figure className="fluxo" aria-label="Diagrama da tramitação de uma proposta">
      <div className="fluxo-tipos" role="tablist" aria-label="Tipo de proposta">
        {FLUXOS.map((f) => (
          <button
            key={f.sigla}
            type="button"
            role="tab"
            aria-selected={f.sigla === sigla}
            className="fluxo-tipo"
            onClick={() => trocarTipo(f.sigla)}
          >
            <span className="sigla">{f.sigla}</span>
            <small>{f.nome}</small>
          </button>
        ))}
      </div>

      <p className="fluxo-resumo">{fluxo.resumo}</p>

      <div className="fluxo-opcoes">
        {fluxo.escolheOrigem && (
          <fieldset className="fluxo-origem">
            <legend>Começa em</legend>
            {(["camara", "senado"] as const).map((c) => (
              <label key={c} className={`ent-borda ent-${c}`}>
                <input type="radio" name="origem" checked={origem === c} onChange={() => setOrigem(c)} />
                {c === "camara" ? "Câmara" : "Senado"}
                <small>{c === "camara" ? "deputados, presidente, cidadãos" : "senadores"}</small>
              </label>
            ))}
          </fieldset>
        )}
        <ul className="fluxo-legenda" aria-label="Cores das etapas">
          {(["camara", "senado", "legislativo", "executivo"] as const).map((c) => (
            <li key={c}>
              <span className={`ponto ent-${c}`} aria-hidden />
              {c === "legislativo" ? "Congresso (as duas Casas)" : c === "executivo" ? "Presidente" : CLASSES[c].nome}
            </li>
          ))}
        </ul>
      </div>

      <ol className="fluxo-etapas">
        {fluxo.etapas.map((e, i) => {
          const classe = classeOnde(e.onde, casa);
          const ativa = i === aberta;
          const votos = textoPorCasa(e.votos, e.onde, casa);
          return (
            <li key={`${fluxo.sigla}-${e.id}`} className={`etapa ${classe ? `ent-${classe}` : "ent-neutro"}${ativa ? " ativa" : ""}`}>
              <div className="etapa-caixa">
                <button
                  type="button"
                  className="etapa-cabeca"
                  aria-expanded={ativa}
                  onClick={() => setAberta(ativa ? -1 : i)}
                >
                  <span className="etapa-num" aria-hidden>
                    {i + 1}
                  </span>
                  <span className="etapa-texto">
                    <span className="etapa-onde">
                      {nomeOnde(e.onde, casa)}
                      {e.condicao && <em> · {e.condicao}</em>}
                    </span>
                    <strong>{e.titulo}</strong>
                    <span className="etapa-resumo">{textoPorCasa(e.resumo, e.onde, casa)}</span>
                  </span>
                </button>
                {(votos || e.prazo) && (
                  <p className="etapa-selos">
                    {votos && <span className="etapa-selo"><b>Votos</b> {votos}</span>}
                    {e.prazo && <span className="etapa-selo"><b>Prazo</b> {e.prazo}</span>}
                  </p>
                )}
                {ativa && e.detalhes.length > 0 && (
                  <ul className="etapa-detalhes">
                    {e.detalhes.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                )}
              </div>
              {e.saidas && (
                <ul className="etapa-saidas" aria-label="Outros caminhos">
                  {e.saidas.map((s) => (
                    <li key={s.quando} className={s.fim ? "fim" : undefined}>
                      <span>{s.quando}</span>
                      <span aria-hidden>→</span>
                      <strong>{s.destino}</strong>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
        <li className="etapa-resultado">
          <span aria-hidden>✓</span> {fluxo.resultado}
        </li>
      </ol>

      <div className="fluxo-passos">
        <button type="button" className="chip" disabled={aberta <= 0} onClick={() => setAberta(aberta - 1)}>
          ← Etapa anterior
        </button>
        <span className="meta" aria-live="polite">
          {aberta >= 0 ? `Etapa ${aberta + 1} de ${total}` : `${total} etapas`}
        </span>
        <button type="button" className="chip" disabled={aberta >= total - 1} onClick={() => setAberta(aberta + 1)}>
          Próxima etapa →
        </button>
      </div>
      <figcaption className="discreto">
        Toque numa etapa para ver os detalhes. Fontes: Constituição Federal, arts. 60 a 69 e 166, e os regimentos da
        Câmara e do Senado.
      </figcaption>
    </figure>
  );
}
