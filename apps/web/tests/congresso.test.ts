import { describe, expect, it } from "vitest";

import { atribuirSlugs } from "@/lib/dados";
import {
  FILTROS_VAZIOS,
  LIMITE_AUTO_EXPANDIR,
  SEM_PARTIDO,
  agruparPorCasa,
  alternarItem,
  contarPartidos,
  estaAberto,
  filtrar,
  idPartido,
} from "@/lib/congresso";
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

describe("agrupamento por Casa e partido", () => {
  it("separa as Casas e ordena os partidos do maior para o menor", () => {
    const grupos = agruparPorCasa(base);
    expect(grupos.map((g) => [g.casa, g.total])).toEqual([
      ["camara", 51],
      ["senado", 2],
    ]);
    expect(grupos[0].partidos.map((p) => p.sigla)).toEqual(["AAA", "BBB", SEM_PARTIDO]);
    expect(grupos[0].partidos[1].pessoas).toHaveLength(20);
    expect(grupos[1].partidos.map((p) => p.id)).toContain(idPartido("senado", "CCC"));
  });

  it("deixa de fora a Casa sem ninguém visível", () => {
    const visiveis = filtrar(base, { ...FILTROS_VAZIOS, partidos: ["BBB"] });
    expect(agruparPorCasa(visiveis).map((g) => g.casa)).toEqual(["camara"]);
  });

  it("com muita gente, abre só o partido clicado", () => {
    expect(base.length).toBeGreaterThan(LIMITE_AUTO_EXPANDIR);
    const abertos = new Set([idPartido("camara", "BBB")]);
    expect(estaAberto(idPartido("camara", "BBB"), base.length, abertos)).toBe(true);
    expect(estaAberto(idPartido("senado", "BBB"), base.length, abertos)).toBe(false);
  });

  it("depois de filtrar, abre tudo sozinho quando cabe na tela", () => {
    const visiveis = filtrar(base, { ...FILTROS_VAZIOS, busca: "jose" });
    expect(estaAberto(idPartido("camara", SEM_PARTIDO), visiveis.length, new Set())).toBe(true);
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
