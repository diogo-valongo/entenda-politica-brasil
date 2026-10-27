import { describe, expect, it } from "vitest";

import { atribuirSlugs } from "@/lib/dados";
import {
  FILTROS_VAZIOS,
  LIMITE_AUTO_EXPANDIR,
  SEM_PARTIDO,
  alternarItem,
  contarPartidos,
  filtrar,
  idPartido,
  montarGrafo,
} from "@/lib/grafo";
import type { Casa, ParlamentarBruto } from "@/lib/tipos";

function bruto(i: number, fonte: Casa, partido: string | null, uf = "SP", nome = `Pessoa ${i}`) {
  return {
    fonte,
    id_externo: String(i),
    nome_publico: nome,
    nome_civil: null,
    partido,
    uf,
    cargo: fonte === "camara" ? "Deputado Federal" : "Senador",
    inicio_mandato: "2023-02-01",
    fim_mandato: null,
    url_foto: null,
    email: null,
    extras: {},
    slug: `pessoa-${i}-${uf.toLowerCase()}`,
  } satisfies ParlamentarBruto;
}

const base = atribuirSlugs([
  ...Array.from({ length: 30 }, (_, i) => bruto(i, "camara", "AAA")),
  ...Array.from({ length: 20 }, (_, i) => bruto(100 + i, "camara", "BBB", "MG")),
  bruto(200, "camara", null, "PE", "José Conceição"),
  bruto(300, "senado", "AAA", "RJ"),
  bruto(301, "senado", "CCC", "RJ"),
]);

describe("filtro por partido", () => {
  it("mostra só os partidos escolhidos", () => {
    const r = filtrar(base, { ...FILTROS_VAZIOS, partidos: ["BBB"] });
    expect(r).toHaveLength(20);
    expect(r.every((p) => p.partido === "BBB")).toBe(true);
  });

  it("aceita mais de um partido e trata quem não tem partido", () => {
    const r = filtrar(base, { ...FILTROS_VAZIOS, partidos: ["CCC", SEM_PARTIDO] });
    expect(r.map((p) => p.id_externo).sort()).toEqual(["200", "301"]);
  });

  it("combina partido, estado e Casa", () => {
    const r = filtrar(base, { ...FILTROS_VAZIOS, partidos: ["AAA"], uf: "RJ", casas: ["senado"] });
    expect(r.map((p) => p.id_externo)).toEqual(["300"]);
  });

  it("busca ignora acentos", () => {
    expect(filtrar(base, { ...FILTROS_VAZIOS, busca: "jose conceicao" })).toHaveLength(1);
  });

  it("conta parlamentares por partido, do maior para o menor", () => {
    expect(contarPartidos(base)).toEqual([
      { sigla: "AAA", total: 31 },
      { sigla: "BBB", total: 20 },
      { sigla: "CCC", total: 1 },
      { sigla: SEM_PARTIDO, total: 1 },
    ]);
  });
});

describe("grafo", () => {
  it("com muita gente, mostra partidos fechados até o clique", () => {
    const { nos } = montarGrafo(base, new Set());
    expect(base.length).toBeGreaterThan(LIMITE_AUTO_EXPANDIR);
    expect(nos.filter((n) => n.tipo === "pessoa")).toHaveLength(0);
    expect(nos.filter((n) => n.tipo === "partido").map((n) => n.id)).toContain(
      idPartido("senado", "CCC"),
    );
  });

  it("abre só o partido clicado, na Casa certa", () => {
    const { nos, arestas } = montarGrafo(base, new Set([idPartido("camara", "BBB")]));
    const pessoas = nos.filter((n) => n.tipo === "pessoa");
    expect(pessoas).toHaveLength(20);
    expect(pessoas.every((n) => n.pai === idPartido("camara", "BBB"))).toBe(true);
    expect(arestas).toHaveLength(nos.length - 1); // é uma árvore
  });

  it("depois de filtrar por partido, abre tudo sozinho quando cabe na tela", () => {
    const visiveis = filtrar(base, { ...FILTROS_VAZIOS, partidos: ["BBB", "CCC"] });
    const { nos } = montarGrafo(visiveis, new Set());
    expect(nos.filter((n) => n.tipo === "pessoa")).toHaveLength(21);
    expect(nos.some((n) => n.rotulo === "AAA")).toBe(false);
  });
});

describe("filtro de Casa", () => {
  it("desmarcar uma Casa com as duas visíveis deixa só a outra", () => {
    expect(alternarItem([], "camara")).toEqual(["senado"]);
  });
  it("marcar de novo volta para todas", () => {
    expect(alternarItem(["senado"], "camara")).toEqual([]);
  });
});

describe("slugs", () => {
  it("desfaz colisões de nome entre Casas", () => {
    const [a, b] = atribuirSlugs([bruto(1, "camara", "A"), { ...bruto(1, "senado", "A") }]);
    expect(a.slugSite).toBe("pessoa-1-sp");
    expect(b.slugSite).toBe("pessoa-1-sp-senado");
  });
});
