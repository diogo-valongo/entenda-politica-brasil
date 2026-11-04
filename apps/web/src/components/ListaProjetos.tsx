"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import IconeResumo from "@/components/IconeResumo";
import { TEMAS, type Tema } from "@/lib/temas-lista";
import type { Casa, Categoria, Status } from "@/lib/tipos";

export interface ItemProjeto {
  slug: string;
  rotulo: string;
  ementa: string;
  /** Resumo em linguagem simples, quando existe; a lista mostra ele no lugar da ementa. */
  resumo: string | null;
  /** "Fulano (PT-SP)" ou "Fulano (PT-SP) e mais 2". */
  autoria: string | null;
  categoria: Categoria;
  tema: Tema;
  temasSecundarios: Tema[];
  status: Status;
  situacao: string | null;
  ultimaVotacao: string | null;
  casas: Casa[];
}

const TIPOS: { id: Categoria; nome: string; explicacao: string }[] = [
  { id: "constitucional", nome: "Constituição", explicacao: "Propostas de emenda à Constituição (PEC)." },
  {
    id: "legislativa",
    nome: "Leis",
    explicacao: "Projetos de lei, leis complementares, medidas provisórias e decretos legislativos.",
  },
  {
    id: "estrutural",
    nome: "Orçamento e gastos",
    explicacao:
      "Projetos de lei do Congresso sobre o orçamento (PLN). Eles são votados em sessão conjunta do Congresso, cujos votos ainda não coletamos; aparecem aqui quando passam por votação nominal na Câmara ou no Senado.",
  },
];

const STATUS: { id: Status | "todos"; nome: string }[] = [
  { id: "todos", nome: "Todos" },
  { id: "em_andamento", nome: "Em andamento" },
  { id: "concluido", nome: "Concluídos" },
];

const NOME_CASA: Record<Casa, string> = { camara: "Câmara", senado: "Senado" };

const NOME_TEMA = Object.fromEntries(TEMAS.map((t) => [t.id, t.nome])) as Record<Tema, string>;
const temDoTema = (i: ItemProjeto, t: Tema) => i.tema === t || i.temasSecundarios.includes(t);

/** O assunto escolhido fica no endereço (?tema=saude), para dar para compartilhar o link. */
function lerTemaDaUrl(): Tema | "todos" {
  const t = new URLSearchParams(window.location.search).get("tema");
  return t && t in NOME_TEMA ? (t as Tema) : "todos";
}

export default function ListaProjetos({ itens }: { itens: ItemProjeto[] }) {
  const [tema, setTema] = useState<Tema | "todos">("todos");
  const [tipo, setTipo] = useState<Categoria | "todos">("todos");
  const [status, setStatus] = useState<Status | "todos">("todos");
  const [busca, setBusca] = useState("");

  useEffect(() => setTema(lerTemaDaUrl()), []);

  function escolherTema(t: Tema | "todos") {
    setTema(t);
    const url = new URL(window.location.href);
    if (t === "todos") url.searchParams.delete("tema");
    else url.searchParams.set("tema", t);
    window.history.replaceState(null, "", url);
  }

  const porTema = useMemo(() => {
    const c = Object.fromEntries(TEMAS.map((t) => [t.id, 0])) as Record<Tema, number>;
    for (const i of itens) for (const t of new Set([i.tema, ...i.temasSecundarios])) c[t]++;
    return c;
  }, [itens]);

  const doTema = useMemo(
    () => (tema === "todos" ? itens : itens.filter((i) => temDoTema(i, tema))),
    [itens, tema],
  );

  const porTipo = useMemo(() => {
    const c: Record<Categoria, number> = { constitucional: 0, legislativa: 0, estrutural: 0 };
    for (const i of doTema) c[i.categoria]++;
    return c;
  }, [doTema]);

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return doTema.filter(
      (i) =>
        (tipo === "todos" || i.categoria === tipo) &&
        (status === "todos" || i.status === status) &&
        (termo === "" ||
          i.rotulo.toLowerCase().includes(termo) ||
          i.ementa.toLowerCase().includes(termo) ||
          (i.resumo ?? "").toLowerCase().includes(termo) ||
          (i.autoria ?? "").toLowerCase().includes(termo)),
    );
  }, [doTema, tipo, status, busca]);

  const tipoAtual = TIPOS.find((t) => t.id === tipo);
  const temasVisiveis = TEMAS.filter((t) => porTema[t.id] > 0);

  return (
    <div className="projetos">
      <h2 className="pergunta-tema">Sobre qual assunto você quer saber?</h2>
      <div className="temas" role="group" aria-label="Assunto">
        <button
          type="button"
          className="tema-botao"
          aria-pressed={tema === "todos"}
          onClick={() => escolherTema("todos")}
        >
          <span>Todos os assuntos</span>
          <small>{itens.length}</small>
        </button>
        {temasVisiveis.map((t) => (
          <button
            key={t.id}
            type="button"
            className="tema-botao"
            data-tema={t.id}
            aria-pressed={tema === t.id}
            onClick={() => escolherTema(t.id)}
          >
            <span>{t.nome}</span>
            <small>{porTema[t.id]}</small>
          </button>
        ))}
      </div>

      <div className="barra-filtros">
        <div className="filtros-linha">
          <div className="chips" role="group" aria-label="Tipo de proposta">
            <button
              type="button"
              className="chip"
              aria-pressed={tipo === "todos"}
              onClick={() => setTipo("todos")}
            >
              Todos os tipos
            </button>
            {TIPOS.filter((t) => porTipo[t.id] > 0 || tipo === t.id).map((t) => (
              <button
                key={t.id}
                type="button"
                className="chip"
                aria-pressed={tipo === t.id}
                onClick={() => setTipo(t.id)}
              >
                {t.nome} <small>{porTipo[t.id]}</small>
              </button>
            ))}
          </div>
          <div className="chips" role="group" aria-label="Situação">
            {STATUS.map((s) => (
              <button
                key={s.id}
                type="button"
                className="chip"
                aria-pressed={status === s.id}
                onClick={() => setStatus(s.id)}
              >
                {s.nome}
              </button>
            ))}
          </div>
        </div>
        <input
          id="busca-projetos"
          type="search"
          placeholder="Buscar por número, palavra ou autor"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>
      {tipoAtual && <p className="discreto">{tipoAtual.explicacao}</p>}

      {visiveis.length === 0 ? (
        <p className="discreto">Nenhuma proposta com esses filtros.</p>
      ) : (
        <ul className="lista-projetos">
          {visiveis.map((i) => (
            <li key={i.slug}>
              <Link href={`/projetos/${i.slug}/`} className="cartao">
                <span className="linha-topo">
                  <strong>{i.rotulo}</strong>
                  <span className="selos">
                    {i.tema !== "outros" && (
                      <span className="selo selo-tema" data-tema={i.tema}>
                        {NOME_TEMA[i.tema]}
                      </span>
                    )}
                    {i.resumo && (
                      <span className="selo selo-resumo" title="Tem resumo em palavras simples">
                        <IconeResumo />
                        <span className="sr-only">Tem resumo em palavras simples</span>
                      </span>
                    )}
                    <span className={`selo ${i.status === "concluido" ? "" : "rascunho"}`}>
                      {i.status === "concluido" ? "concluído" : "em andamento"}
                    </span>
                  </span>
                </span>
                {i.autoria && <span className="autoria-card">Autoria: {i.autoria}</span>}
                <p>{i.resumo ?? i.ementa}</p>
                <span className="meta">
                  {i.ultimaVotacao && `Última votação em ${i.ultimaVotacao.split("-").reverse().join("/")}`}
                  {i.casas.length > 0 && ` · ${i.casas.map((c) => NOME_CASA[c]).join(" e ")}`}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
