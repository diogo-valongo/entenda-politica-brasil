"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { agruparPorPartido, type MembroCasa } from "@/lib/composicao";

function iniciais(nome: string): string {
  const partes = nome.split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] ?? "") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
}

const FATIA_COM_ROTULO = 0.045;

function Cartao({ m }: { m: MembroCasa }) {
  const conteudo = (
    <>
      {m.foto ? (
        <img className="pessoa-foto" src={m.foto} alt="" loading="lazy" />
      ) : (
        <span className="pessoa-foto" aria-hidden="true">
          {iniciais(m.nome)}
        </span>
      )}
      <span className="pessoa-nome">{m.nome}</span>
      {m.meta && <span className="meta">{m.meta}</span>}
    </>
  );
  if (!m.href) return <li><span className="pessoa">{conteudo}</span></li>;
  return (
    <li>
      {m.href.startsWith("/") ? (
        <Link className="pessoa" href={m.href}>
          {conteudo}
        </Link>
      ) : (
        <a className="pessoa" href={m.href}>
          {conteudo}
        </a>
      )}
    </li>
  );
}

/**
 * Uma Casa legislativa numa barra de cadeiras por partido, com os partidos que abrem em
 * cartões. Versão enxuta do mapa do Congresso, para a Alerj e a bancada de um estado.
 */
export default function ComposicaoCasa({
  id,
  titulo,
  unidade,
  membros,
  abrirAte = 12,
}: {
  id: string;
  titulo: string;
  unidade: [string, string];
  membros: MembroCasa[];
  /** Com até tantas pessoas, todos os partidos já vêm abertos. */
  abrirAte?: number;
}) {
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [abertos, setAbertos] = useState<Set<string>>(new Set());
  const partidos = useMemo(() => agruparPorPartido(membros), [membros]);
  const tudoAberto = membros.length <= abrirAte;
  const visiveis = escolhido ? partidos.filter((p) => p.sigla === escolhido) : partidos;

  const alternar = (sigla: string) =>
    setAbertos((atual) => {
      const novo = new Set(atual);
      if (novo.has(sigla)) novo.delete(sigla);
      else novo.add(sigla);
      return novo;
    });

  return (
    <section className="casa" aria-labelledby={`titulo-${id}`}>
      <header className="casa-topo">
        <h3 id={`titulo-${id}`}>{titulo}</h3>
        <span className="meta">
          {membros.length} {membros.length === 1 ? unidade[0] : unidade[1]}
        </span>
      </header>
      <div className="plenario" role="group" aria-label={`Cadeiras por partido: ${titulo}`}>
        {partidos.map(({ sigla, membros: ms }) => {
          const fatia = ms.length / membros.length;
          return (
            <button
              key={sigla}
              type="button"
              className="fatia"
              style={{ flexGrow: ms.length }}
              aria-pressed={escolhido === sigla}
              data-apagado={(escolhido !== null && escolhido !== sigla) || undefined}
              title={`${sigla}: ${ms.length} (${Math.round(fatia * 100)}%)`}
              onClick={() => {
                setEscolhido((e) => (e === sigla ? null : sigla));
                setAbertos((a) => new Set(a).add(sigla));
              }}
            >
              {fatia >= FATIA_COM_ROTULO ? sigla : <span className="so-leitor">{sigla}</span>}
            </button>
          );
        })}
      </div>
      {escolhido && (
        <button type="button" className="botao-texto" onClick={() => setEscolhido(null)}>
          Mostrar todos os partidos
        </button>
      )}
      <ul className="partidos">
        {visiveis.map((pt) => {
          const aberto = tudoAberto || escolhido === pt.sigla || abertos.has(pt.sigla);
          return (
            <li key={pt.sigla}>
              <button
                type="button"
                className="partido"
                aria-expanded={aberto}
                aria-controls={`lista-${id}-${pt.sigla}`}
                disabled={tudoAberto}
                onClick={() => alternar(pt.sigla)}
              >
                <span className="partido-sigla">{pt.sigla}</span>
                <span className="partido-barra" aria-hidden="true">
                  <span style={{ width: `${(pt.membros.length / membros.length) * 100}%` }} />
                </span>
                <span className="meta">{pt.membros.length}</span>
              </button>
              {aberto && (
                <ul className="pessoas" id={`lista-${id}-${pt.sigla}`}>
                  {pt.membros.map((m) => (
                    <Cartao key={m.chave} m={m} />
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
