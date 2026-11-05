"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import {
  type Agrupamento,
  type Filtros,
  FILTROS_VAZIOS,
  LIMITE_AUTO_EXPANDIR,
  NOME_CASA,
  agrupar,
  contarPartidos,
  deUf,
  emUf,
  estaAberto,
  filtrar,
  nomeUf,
  partidoDe,
} from "@/lib/congresso";
import type { Casa, Parlamentar } from "@/lib/tipos";

export type PessoaMapa = Pick<
  Parlamentar,
  "fonte" | "id_externo" | "nome_publico" | "nome_civil" | "partido" | "uf" | "slugSite" | "url_foto"
>;

function plural(n: number, um: string, varios: string): string {
  return `${n} ${n === 1 ? um : varios}`;
}

function iniciais(nome: string): string {
  const partes = nome.split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] ?? "") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
}

/**
 * A composição da Casa numa barra só: cada partido ocupa a fatia das cadeiras que tem.
 * Clicar numa fatia liga ou desliga o filtro daquele partido. A sigla só aparece
 * quando cabe inteira na fatia; nas estreitas ela fica na dica e no leitor de tela.
 */
function Plenario({
  casa,
  pessoas,
  escolhidos,
  alternar,
}: {
  casa: Casa;
  pessoas: Parlamentar[];
  escolhidos: string[];
  alternar: (sigla: string) => void;
}) {
  const partidos = contarPartidos(pessoas);
  const barra = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = barra.current;
    if (!el) return;
    const medir = () => {
      for (const fatia of el.querySelectorAll<HTMLElement>(".fatia")) {
        const rotulo = fatia.querySelector<HTMLElement>(".fatia-rotulo");
        if (!rotulo) continue;
        const cabe = rotulo.offsetWidth <= fatia.clientWidth - 4;
        if (cabe) delete fatia.dataset.semRotulo;
        else fatia.dataset.semRotulo = "";
      }
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, [partidos.length, pessoas.length]);

  return (
    <div className="plenario" ref={barra} role="group" aria-label={`Cadeiras por partido: ${NOME_CASA[casa]}`}>
      {partidos.map(({ sigla, total }) => {
        const fatia = total / pessoas.length;
        const ativo = escolhidos.length === 0 || escolhidos.includes(sigla);
        return (
          <button
            key={sigla}
            type="button"
            className="fatia"
            style={{ flexGrow: total }}
            aria-pressed={escolhidos.includes(sigla)}
            aria-label={`${sigla}: ${plural(total, "cadeira", "cadeiras")}`}
            data-apagado={!ativo || undefined}
            title={`${sigla}: ${plural(total, "cadeira", "cadeiras")} (${Math.round(fatia * 100)}%)`}
            onClick={() => alternar(sigla)}
          >
            <span className="fatia-rotulo" aria-hidden="true">
              {sigla}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function CartaoPessoa({ p, meta }: { p: Parlamentar; meta: string }) {
  return (
    <li>
      <Link className="pessoa" href={`/pessoa/${p.slugSite}/`}>
        {p.url_foto ? (
          <img className="pessoa-foto" src={p.url_foto} alt="" loading="lazy" />
        ) : (
          <span className="pessoa-foto" aria-hidden="true">
            {iniciais(p.nome_publico)}
          </span>
        )}
        <span className="pessoa-nome">{p.nome_publico}</span>
        <span className="meta">{meta}</span>
      </Link>
    </li>
  );
}

const UNIDADE: Record<Casa, [string, string]> = {
  camara: ["deputado", "deputados"],
  senado: ["senador", "senadores"],
};

const PARAMETROS_URL = { uf: "uf", por: "por" } as const;

export default function MapaPoder({
  casa,
  pessoas,
  agrupamentoInicial = "partido",
  abrirAte = LIMITE_AUTO_EXPANDIR,
}: {
  casa: Casa;
  pessoas: PessoaMapa[];
  agrupamentoInicial?: Agrupamento;
  /** Até quantas pessoas visíveis os grupos já vêm abertos. */
  abrirAte?: number;
}) {
  const [filtros, setFiltros] = useState<Filtros>({ ...FILTROS_VAZIOS, casas: [casa] });
  const [por, setPor] = useState<Agrupamento>(agrupamentoInicial);
  const [abertos, setAbertos] = useState<Set<string>>(new Set());

  const lista = useMemo(() => (pessoas as Parlamentar[]).filter((p) => p.fonte === casa), [pessoas, casa]);
  const ufs = useMemo(
    () => [...new Set(lista.map((p) => p.uf))].sort((a, b) => nomeUf(a).localeCompare(nomeUf(b), "pt-BR")),
    [lista],
  );

  // O estado e o agrupamento ficam no endereço (?uf=RJ&por=uf), para dar para compartilhar o link.
  useEffect(() => {
    const busca = new URLSearchParams(window.location.search);
    const uf = busca.get(PARAMETROS_URL.uf)?.toUpperCase() ?? null;
    if (uf && ufs.includes(uf)) setFiltros((f) => ({ ...f, uf }));
    const agrup = busca.get(PARAMETROS_URL.por);
    if (agrup === "uf" || agrup === "partido") setPor(agrup);
  }, [ufs]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (filtros.uf) url.searchParams.set(PARAMETROS_URL.uf, filtros.uf);
    else url.searchParams.delete(PARAMETROS_URL.uf);
    if (por !== agrupamentoInicial) url.searchParams.set(PARAMETROS_URL.por, por);
    else url.searchParams.delete(PARAMETROS_URL.por);
    window.history.replaceState(null, "", url);
  }, [filtros.uf, por, agrupamentoInicial]);

  // Chips e barra de cadeiras respeitam os outros filtros, para mostrar só partidos com gente visível.
  const semPartido = useMemo(() => filtrar(lista, { ...filtros, partidos: [] }), [lista, filtros]);
  const partidos = useMemo(() => contarPartidos(semPartido), [semPartido]);
  const visiveis = useMemo(() => filtrar(lista, filtros), [lista, filtros]);
  const grupos = useMemo(() => agrupar(casa, visiveis, por), [casa, visiveis, por]);
  const maior = Math.max(1, ...grupos.map((g) => g.total));
  // Com poucos resultados, ou com um estado escolhido, tudo já vem aberto e o cabeçalho deixa de ser botão.
  const tudoAberto = filtros.uf !== null || visiveis.length <= abrirAte;
  const [um, varios] = UNIDADE[casa];

  const alternarAberto = (id: string) =>
    setAbertos((atual) => {
      const novo = new Set(atual);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });

  const alternarPartido = (sigla: string) =>
    setFiltros((f) => ({
      ...f,
      partidos: f.partidos.includes(sigla)
        ? f.partidos.filter((s) => s !== sigla)
        : [...f.partidos, sigla],
    }));

  return (
    <div className="mapa">
      <div className="filtros">
        <fieldset>
          <legend>Seu estado</legend>
          <select
            id="uf"
            value={filtros.uf ?? ""}
            onChange={(e) => setFiltros((f) => ({ ...f, uf: e.target.value || null }))}
          >
            <option value="">Todos os estados</option>
            {ufs.map((uf) => (
              <option key={uf} value={uf}>
                {nomeUf(uf)} ({uf})
              </option>
            ))}
          </select>
        </fieldset>

        <fieldset>
          <legend>Buscar</legend>
          <input
            id="busca"
            type="search"
            placeholder={casa === "camara" ? "Nome do deputado" : "Nome do senador"}
            value={filtros.busca}
            onChange={(e) => setFiltros((f) => ({ ...f, busca: e.target.value }))}
          />
        </fieldset>

        <fieldset>
          <legend>Partido</legend>
          <div className="chips">
            {partidos.map(({ sigla, total }) => (
              <button
                key={sigla}
                type="button"
                className="chip"
                aria-pressed={filtros.partidos.includes(sigla)}
                onClick={() => alternarPartido(sigla)}
              >
                {sigla}
                <small>{total}</small>
              </button>
            ))}
          </div>
          {filtros.partidos.length > 0 && (
            <button
              type="button"
              className="botao-texto"
              onClick={() => setFiltros((f) => ({ ...f, partidos: [] }))}
            >
              Mostrar todos os partidos
            </button>
          )}
        </fieldset>

        <p className="discreto" aria-live="polite">
          {plural(visiveis.length, `${um} encontrado`, `${varios} encontrados`)}
          {filtros.uf ? ` ${emUf(filtros.uf)}` : ""}.
        </p>
      </div>

      <div className="congresso">
        <section className="casa" aria-labelledby={`titulo-${casa}`}>
          <header className="casa-topo">
            <h2 id={`titulo-${casa}`}>
              {filtros.uf ? `Bancada ${deUf(filtros.uf)}` : "Cadeiras por partido"}
            </h2>
            <span className="meta">{plural(semPartido.length, um, varios)}</span>
          </header>
          {semPartido.length > 0 && (
            <Plenario casa={casa} pessoas={semPartido} escolhidos={filtros.partidos} alternar={alternarPartido} />
          )}

          <div className="agrupar" role="group" aria-label="Agrupar a lista">
            <span className="meta">Agrupar por</span>
            {(["partido", "uf"] as Agrupamento[]).map((opcao) => (
              <button
                key={opcao}
                type="button"
                className="chip"
                aria-pressed={por === opcao}
                onClick={() => setPor(opcao)}
              >
                {opcao === "partido" ? "Partido" : "Estado"}
              </button>
            ))}
          </div>

          {grupos.length === 0 && (
            <p className="discreto">Ninguém com esses filtros. Tente outro nome, estado ou partido.</p>
          )}
          <ul className="partidos">
            {grupos.map((g) => {
              const aberto = tudoAberto || estaAberto(g.id, visiveis.length, abertos, abrirAte);
              return (
                <li key={g.id}>
                  <button
                    type="button"
                    className="partido"
                    aria-expanded={aberto}
                    aria-controls={`lista-${g.id}`}
                    disabled={tudoAberto}
                    onClick={() => alternarAberto(g.id)}
                  >
                    <span className="partido-sigla">
                      {g.nome ?? g.rotulo}
                      {g.nome && <small> {g.rotulo}</small>}
                    </span>
                    <span className="partido-barra" aria-hidden="true">
                      <span style={{ width: `${(g.total / maior) * 100}%` }} />
                    </span>
                    <span className="meta">{g.total}</span>
                  </button>
                  {aberto && (
                    <ul className="pessoas" id={`lista-${g.id}`}>
                      {g.pessoas.map((p) => (
                        <CartaoPessoa key={p.slugSite} p={p} meta={por === "partido" ? p.uf : partidoDe(p)} />
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
        <p className="fonte">Fonte: {NOME_CASA[casa]}, dados abertos.</p>
      </div>
    </div>
  );
}
