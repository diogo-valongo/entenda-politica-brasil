"use client";

import { useState } from "react";

import { montarMensagem, POSICOES, type DadosMensagem, type Posicao } from "@/lib/mensagem";

/** Formulário que gera a mensagem pronta para copiar ou abrir no e-mail. */
export default function ModeloMensagem({ email, destinatario = "" }: { email?: string | null; destinatario?: string }) {
  const [d, setD] = useState<DadosMensagem>({ destinatario, nome: "", cidade: "", proposta: "", posicao: "apoiar", motivo: "" });
  const [copiado, setCopiado] = useState(false);
  const { assunto, corpo } = montarMensagem(d);
  const campo = (k: keyof DadosMensagem) => ({
    value: d[k],
    onChange: (e: { target: { value: string } }) => {
      setCopiado(false);
      setD({ ...d, [k]: e.target.value });
    },
  });

  async function copiar() {
    try {
      await navigator.clipboard.writeText(`Assunto: ${assunto}\n\n${corpo}`);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <div className="mensagem">
      <form className="mensagem-campos" onSubmit={(e) => e.preventDefault()}>
        <label>
          Para quem
          <input type="text" placeholder="Nome do deputado ou senador" {...campo("destinatario")} />
        </label>
        <label>
          Proposta
          <input type="text" placeholder="Ex.: PL 2338/2023" {...campo("proposta")} />
        </label>
        <label>
          Seu nome
          <input type="text" autoComplete="name" {...campo("nome")} />
        </label>
        <label>
          Sua cidade e estado
          <input type="text" placeholder="Ex.: Recife (PE)" {...campo("cidade")} />
        </label>
        <fieldset>
          <legend>O que você pede</legend>
          <div className="chips">
            {(Object.keys(POSICOES) as Posicao[]).map((p) => (
              <button
                key={p}
                type="button"
                className="chip"
                aria-pressed={d.posicao === p}
                onClick={() => {
                  setCopiado(false);
                  setD({ ...d, posicao: p });
                }}
              >
                {POSICOES[p].rotulo}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="largo">
          {POSICOES[d.posicao].perguntaMotivo}
          <textarea rows={2} placeholder={POSICOES[d.posicao].exemploMotivo} {...campo("motivo")} />
        </label>
      </form>
      <div className="mensagem-previa">
        <p className="legenda-titulo">Sua mensagem</p>
        <p className="mensagem-assunto">
          <b>Assunto:</b> {assunto}
        </p>
        <pre>{corpo}</pre>
        <div className="mensagem-acoes">
          <button type="button" className="botao" onClick={copiar}>
            {copiado ? "Copiado" : "Copiar texto"}
          </button>
          <a
            className="botao secundario"
            href={`mailto:${email ?? ""}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`}
          >
            Abrir no e-mail
          </a>
        </div>
        <p className="discreto">Nada do que você digita sai do seu navegador.</p>
      </div>
    </div>
  );
}
