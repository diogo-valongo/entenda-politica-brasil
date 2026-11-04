"use client";

import Link from "next/link";
import { useState } from "react";

import {
  INTENCOES,
  intencoesPara,
  mensagemSobreVoto,
  significadoVoto,
  type Intencao,
  type Remetente,
} from "@/lib/votos";
import type { Casa } from "@/lib/tipos";

export interface ItemVoto {
  id: string;
  casa: Casa;
  data: string;
  /** O que foi votado, como a Casa descreve ("em primeiro turno", "Substitutivo"). */
  descricao: string;
  aprovada: boolean | null;
  voto: string;
  proposta: string;
  hrefProjeto: string;
  ementa: string;
  /** Uma frase do resumo em linguagem simples, quando existe. */
  emUmaFrase: string | null;
  urlTexto: string | null;
  urlFicha: string | null;
  orientacaoPartido: string | null;
  orientacaoGoverno: string | null;
  partido: string | null;
}

const dataBr = (iso: string) => iso.split("-").reverse().join("/");

function Escrever({
  item,
  destinatario,
  cargo,
  email,
  remetente,
  setRemetente,
}: {
  item: ItemVoto;
  destinatario: string;
  cargo: string;
  email: string | null;
  remetente: Remetente;
  setRemetente: (r: Remetente) => void;
}) {
  const opcoes = intencoesPara(significadoVoto(item.voto, item.casa).classe);
  const [intencao, setIntencao] = useState<Intencao>(opcoes[0]);
  const [copiado, setCopiado] = useState(false);
  const { assunto, corpo } = mensagemSobreVoto(
    { destinatario, cargo, proposta: item.proposta, ementa: item.ementa, data: item.data, casa: item.casa, voto: item.voto },
    intencao,
    remetente,
  );
  const campo = (k: keyof Remetente) => ({
    value: remetente[k],
    onChange: (e: { target: { value: string } }) => {
      setCopiado(false);
      setRemetente({ ...remetente, [k]: e.target.value });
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
    <div className="mensagem voto-mensagem">
      <form className="mensagem-campos" onSubmit={(e) => e.preventDefault()}>
        <fieldset>
          <legend>O que você quer dizer</legend>
          <div className="chips">
            {opcoes.map((o) => (
              <button
                key={o}
                type="button"
                className="chip"
                aria-pressed={intencao === o}
                onClick={() => {
                  setCopiado(false);
                  setIntencao(o);
                }}
              >
                {INTENCOES[o].rotulo}
              </button>
            ))}
          </div>
        </fieldset>
        <label>
          Seu nome
          <input type="text" autoComplete="name" {...campo("nome")} />
        </label>
        <label>
          Sua cidade e estado
          <input type="text" placeholder="Ex.: Recife (PE)" {...campo("cidade")} />
        </label>
        <label className="largo">
          {INTENCOES[intencao].perguntaMotivo}
          <textarea rows={2} placeholder={INTENCOES[intencao].exemploMotivo} {...campo("motivo")} />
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

/** Os votos recentes do perfil, cada um com o texto da proposta e um atalho para escrever sobre ele. */
export default function VotosRecentes({
  itens,
  destinatario,
  cargo,
  email,
}: {
  itens: ItemVoto[];
  destinatario: string;
  cargo: string;
  email: string | null;
}) {
  const [aberto, setAberto] = useState<string | null>(null);
  const [remetente, setRemetente] = useState<Remetente>({ nome: "", cidade: "", motivo: "" });

  return (
    <ol className="votos-lista">
      {itens.map((it) => {
        const s = significadoVoto(it.voto, it.casa);
        const divergiu =
          it.orientacaoPartido && /^(sim|não)$/i.test(it.orientacaoPartido) && /^(sim|nao)$/.test(s.classe)
            ? it.orientacaoPartido.toLowerCase() !== s.rotulo.toLowerCase()
            : false;
        return (
          <li key={it.id} className="voto-item">
            <div className="voto-cabeca">
              <span className={`voto-selo voto-${s.classe}`} title={s.explicacao}>
                {s.rotulo}
              </span>
              <div>
                <p className="voto-titulo">
                  <Link href={it.hrefProjeto}>{it.proposta}</Link>
                  <span className="meta">
                    {" "}
                    · {dataBr(it.data)}
                    {it.aprovada !== null && ` · ${it.aprovada ? "aprovada" : "rejeitada"}`}
                  </span>
                </p>
                {it.emUmaFrase && <p className="voto-frase">{it.emUmaFrase}</p>}
              </div>
            </div>

            <details className="voto-detalhes">
              <summary>Texto da proposta e contexto do voto</summary>
              <p>
                <span className="voto-rotulo">Ementa oficial</span> {it.ementa}
              </p>
              {it.descricao && (
                <p>
                  <span className="voto-rotulo">O que foi votado</span> {it.descricao}
                </p>
              )}
              <p>
                <span className="voto-rotulo">O voto</span> {s.explicacao}
              </p>
              {(it.orientacaoPartido || it.orientacaoGoverno) && (
                <p>
                  <span className="voto-rotulo">Orientações</span>
                  {it.orientacaoPartido && ` ${it.partido ?? "Partido"} orientou ${it.orientacaoPartido}.`}
                  {it.orientacaoGoverno && ` O governo orientou ${it.orientacaoGoverno}.`}
                  {divergiu && <strong> Votou diferente do partido.</strong>}
                </p>
              )}
              <p className="voto-links">
                {it.urlTexto && <a href={it.urlTexto}>Texto completo (PDF oficial)</a>}
                {it.urlFicha && (
                  <a href={it.urlFicha}>Ficha de tramitação no {it.casa === "senado" ? "Senado" : "na Câmara"}</a>
                )}
                <Link href={it.hrefProjeto}>Resumo simples e placar no site</Link>
              </p>
            </details>

            <button
              type="button"
              className="botao-texto voto-escrever"
              aria-expanded={aberto === it.id}
              onClick={() => setAberto(aberto === it.id ? null : it.id)}
            >
              {aberto === it.id ? "Fechar mensagem" : `Escrever para ${destinatario} sobre este voto`}
            </button>
            {aberto === it.id && (
              <Escrever
                item={it}
                destinatario={destinatario}
                cargo={cargo}
                email={email}
                remetente={remetente}
                setRemetente={setRemetente}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
