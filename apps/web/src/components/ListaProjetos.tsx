"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import type { Casa, Categoria, Status } from "@/lib/tipos";

export interface ItemProjeto {
  slug: string;
  rotulo: string;
  ementa: string;
  /** Resumo em linguagem simples, quando existe; a lista mostra ele no lugar da ementa. */
  resumo: string | null;
  categoria: Categoria;
  status: Status;
  situacao: string | null;
  ultimaVotacao: string | null;
  casas: Casa[];
}

const ABAS: { id: Categoria; nome: string; explicacao: string }[] = [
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

export default function ListaProjetos({ itens }: { itens: ItemProjeto[] }) {
  const [aba, setAba] = useState<Categoria>("constitucional");
  const [status, setStatus] = useState<Status | "todos">("todos");
  const [busca, setBusca] = useState("");

  const contagem = useMemo(() => {
    const c: Record<Categoria, number> = { constitucional: 0, legislativa: 0, estrutural: 0 };
    for (const i of itens) c[i.categoria]++;
    return c;
  }, [itens]);

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return itens.filter(
      (i) =>
        i.categoria === aba &&
        (status === "todos" || i.status === status) &&
        (termo === "" ||
          i.rotulo.toLowerCase().includes(termo) ||
          i.ementa.toLowerCase().includes(termo) ||
          (i.resumo ?? "").toLowerCase().includes(termo)),
    );
  }, [itens, aba, status, busca]);

  const atual = ABAS.find((a) => a.id === aba)!;

  return (
    <div className="projetos">
      <div className="abas" role="tablist" aria-label="Tipo de proposta">
        {ABAS.map((a) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            aria-selected={aba === a.id}
            className="aba"
            onClick={() => setAba(a.id)}
          >
            {a.nome} <small>{contagem[a.id]}</small>
          </button>
        ))}
      </div>
      <p className="discreto">{atual.explicacao}</p>

      <div className="barra-filtros">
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
        <input
          id="busca-projetos"
          type="search"
          placeholder="Buscar por número ou tema"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>

      {visiveis.length === 0 ? (
        <p className="discreto">Nenhuma proposta com esses filtros.</p>
      ) : (
        <ul className="lista-projetos">
          {visiveis.map((i) => (
            <li key={i.slug}>
              <Link href={`/projetos/${i.slug}/`} className="cartao">
                <span className="linha-topo">
                  <strong>{i.rotulo}</strong>
                  <span className={`selo ${i.status === "concluido" ? "" : "rascunho"}`}>
                    {i.status === "concluido" ? "concluído" : "em andamento"}
                  </span>
                </span>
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
