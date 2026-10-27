"use client";

import type { Core, ElementDefinition } from "cytoscape";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  type Filtros,
  FILTROS_VAZIOS,
  NOME_CASA,
  alternarItem,
  contarPartidos,
  filtrar,
  montarGrafo,
  partidoDe,
} from "@/lib/grafo";
import type { Casa, Parlamentar } from "@/lib/tipos";

export type PessoaMapa = Pick<
  Parlamentar,
  "fonte" | "id_externo" | "nome_publico" | "nome_civil" | "partido" | "uf" | "slugSite"
>;

function cor(nome: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
}

function estilo() {
  const tinta = cor("--ink");
  const fundo = cor("--surface");
  return [
    {
      selector: "node",
      style: {
        label: "data(rotulo)",
        color: tinta,
        "font-family": "Source Sans 3, system-ui, sans-serif",
        "font-size": 13,
        "text-valign": "bottom",
        "text-margin-y": 6,
        "text-outline-color": fundo,
        "text-outline-width": 2,
        "min-zoomed-font-size": 8,
        width: 18,
        height: 18,
        "background-color": cor("--node-pessoa"),
        "border-width": 2,
        "border-color": cor("--muted"),
      },
    },
    {
      selector: 'node[tipo = "raiz"], node[tipo = "casa"]',
      style: {
        "background-color": cor("--node-casa"),
        "border-width": 0,
        width: 34,
        height: 34,
        "font-size": 15,
        "font-weight": 700,
      },
    },
    {
      selector: 'node[tipo = "partido"]',
      style: {
        "background-color": cor("--node-partido"),
        "border-width": 0,
        width: "mapData(total, 1, 100, 20, 48)",
        height: "mapData(total, 1, 100, 20, 48)",
        "font-weight": 700,
      },
    },
    { selector: 'node[tipo = "partido"][?expandido]', style: { "border-width": 3, "border-color": tinta } },
    {
      // Nomes na diagonal, para caberem lado a lado quando um partido tem muita gente.
      selector: 'node[tipo = "pessoa"]',
      style: {
        "text-rotation": -Math.PI / 4,
        "text-halign": "left",
        "text-valign": "bottom",
        "text-margin-x": 4,
        "text-margin-y": 2,
        "font-size": 12,
      },
    },
    {
      selector: "edge",
      style: { width: 1.5, "line-color": cor("--line"), "curve-style": "bezier" },
    },
  ];
}

export default function MapaPoder({ pessoas }: { pessoas: PessoaMapa[] }) {
  const router = useRouter();
  const palco = useRef<HTMLDivElement>(null);
  const cy = useRef<Core | null>(null);
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_VAZIOS);
  const [abertos, setAbertos] = useState<Set<string>>(new Set());

  const lista = pessoas as Parlamentar[];
  const ufs = useMemo(() => [...new Set(lista.map((p) => p.uf))].sort(), [lista]);
  // Os chips de partido respeitam os outros filtros, para mostrar só partidos com gente visível.
  const partidos = useMemo(
    () => contarPartidos(filtrar(lista, { ...filtros, partidos: [] })),
    [lista, filtros],
  );
  const visiveis = useMemo(() => filtrar(lista, filtros), [lista, filtros]);
  const grafo = useMemo(() => montarGrafo(visiveis, abertos), [visiveis, abertos]);

  // Os rótulos dos eventos do grafo precisam do router e do estado mais recentes.
  const acoes = useRef({ abrirPessoa: (_slug: string) => {}, alternar: (_id: string) => {} });
  acoes.current.abrirPessoa = (slug) => router.push(`/pessoa/${slug}/`);
  acoes.current.alternar = (id) =>
    setAbertos((atual) => {
      const novo = new Set(atual);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });

  useEffect(() => {
    let ativo = true;
    import("cytoscape").then(({ default: cytoscape }) => {
      if (!ativo || !palco.current) return;
      const instancia = cytoscape({
        container: palco.current,
        style: estilo() as never,
        minZoom: 0.15,
        maxZoom: 3,
        wheelSensitivity: 0.3,
      });
      instancia.on("tap", "node", (evento) => {
        const dados = evento.target.data();
        if (dados.tipo === "pessoa") acoes.current.abrirPessoa(dados.slug);
        if (dados.tipo === "partido") acoes.current.alternar(dados.id);
      });
      cy.current = instancia;
      setAbertos((a) => new Set(a)); // força o primeiro desenho
    });
    return () => {
      ativo = false;
      cy.current?.destroy();
      cy.current = null;
    };
  }, []);

  useEffect(() => {
    const instancia = cy.current;
    if (!instancia) return;
    const elementos: ElementDefinition[] = [
      ...grafo.nos.map((n) => ({ data: { ...n } })),
      ...grafo.arestas.map((a) => ({ data: { id: a.id, source: a.origem, target: a.destino } })),
    ];
    instancia.batch(() => {
      instancia.elements().remove();
      instancia.add(elementos);
    });
    instancia
      .layout({
        name: "breadthfirst",
        directed: true,
        roots: "#raiz",
        spacingFactor: 1.1,
        avoidOverlap: true,
        animate: false,
      } as never)
      .run();
    instancia.fit(undefined, 24);
  }, [grafo]);

  const alternarPartido = (sigla: string) =>
    setFiltros((f) => ({
      ...f,
      partidos: f.partidos.includes(sigla)
        ? f.partidos.filter((s) => s !== sigla)
        : [...f.partidos, sigla],
    }));

  const alternarCasa = (casa: Casa) => setFiltros((f) => ({ ...f, casas: alternarItem(f.casas, casa) }));

  return (
    <>
      <div className="mapa">
        <div className="filtros">
          <fieldset>
            <legend>Buscar</legend>
            <input
              id="busca"
              type="search"
              placeholder="Nome do parlamentar"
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

          <fieldset>
            <legend>Estado</legend>
            <select
              id="uf"
              value={filtros.uf ?? ""}
              onChange={(e) => setFiltros((f) => ({ ...f, uf: e.target.value || null }))}
            >
              <option value="">Todos os estados</option>
              {ufs.map((uf) => (
                <option key={uf} value={uf}>
                  {uf}
                </option>
              ))}
            </select>
          </fieldset>

          <fieldset>
            <legend>Casa</legend>
            <div className="casas">
              {(["camara", "senado"] as Casa[]).map((casa) => (
                <label key={casa}>
                  <input
                    id={`casa-${casa}`}
                    type="checkbox"
                    checked={filtros.casas.length === 0 || filtros.casas.includes(casa)}
                    onChange={() => alternarCasa(casa)}
                  />{" "}
                  {casa === "camara" ? "Câmara" : "Senado"}
                </label>
              ))}
            </div>
          </fieldset>

          <p className="discreto">
            {visiveis.length} {visiveis.length === 1 ? "parlamentar" : "parlamentares"} no mapa.
          </p>
        </div>

        <div className="palco" ref={palco} aria-label="Grafo do Congresso Nacional por partido">
          <span className="palco-dica">Arraste para mover, use a roda ou o gesto de pinça para zoom.</span>
        </div>
      </div>

      <h2>Lista</h2>
      <ul className="lista-pessoas">
        {visiveis.map((p) => (
          <li key={p.slugSite}>
            <Link href={`/pessoa/${p.slugSite}/`}>{p.nome_publico}</Link>
            <span className="meta">
              {partidoDe(p)}-{p.uf} · {p.fonte === "camara" ? "Câmara" : "Senado"}
            </span>
          </li>
        ))}
      </ul>
      <p className="discreto">Fonte: {Object.values(NOME_CASA).join(" e ")}, dados abertos.</p>
    </>
  );
}
