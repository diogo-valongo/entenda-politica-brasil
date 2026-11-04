import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { lerCorrecoes, TEMAS, temasDe } from "@/lib/temas";
import type { Proposicao, ResumoProjeto } from "@/lib/tipos";

const prop = (temas?: string[]): Proposicao => ({
  chave: "PL-1-2025",
  sigla: "PL",
  numero: 1,
  ano: 2025,
  ementa: "Ementa.",
  categoria: "legislativa",
  situacao: null,
  ids_externos: {},
  temas,
});

const resumo = (tema_principal?: string) => ({ tema_principal }) as unknown as ResumoProjeto;

describe("temas", () => {
  it("usa o tema da IA como principal e os oficiais como secundários", () => {
    expect(temasDe(prop(["governo", "saude", "previdencia", "impostos"]), resumo("saude"), {})).toEqual({
      principal: "saude",
      secundarios: ["governo", "previdencia"],
      origem: "resumo",
    });
  });

  it("sem resumo, fica com o primeiro tema oficial", () => {
    expect(temasDe(prop(["seguranca", "direitos"]), null, {})).toMatchObject({
      principal: "seguranca",
      secundarios: ["direitos"],
      origem: "oficial",
    });
  });

  it("a correção manual vale sobre o resto, e ids desconhecidos são ignorados", () => {
    const correcoes = { "PL-1-2025": { principal: "ambiente", secundarios: ["xyz", "economia"] } };
    expect(temasDe(prop(["saude"]), resumo("inventado"), correcoes)).toEqual({
      principal: "ambiente",
      secundarios: ["economia"],
      origem: "correcao",
    });
  });

  it("sem classificação nenhuma, vai para Outros", () => {
    expect(temasDe(prop(), null, {}).principal).toBe("outros");
  });

  it("os ids são os mesmos do pipeline", () => {
    const py = readFileSync(path.resolve(__dirname, "../../../pipelines/src/epb/temas.py"), "utf-8");
    const bloco = py.slice(py.indexOf("TEMAS: dict"), py.indexOf("}", py.indexOf("TEMAS: dict")));
    const idsPy = [...bloco.matchAll(/^\s+"(\w+)":/gm)].map((m) => m[1]);
    expect(idsPy).toEqual(TEMAS.map((t) => t.id).filter((id) => id !== "outros"));
  });

  it("o arquivo de correções do repositório usa só temas válidos", () => {
    const ids = new Set<string>(TEMAS.map((t) => t.id));
    for (const c of Object.values(lerCorrecoes())) {
      expect(ids.has(c.principal)).toBe(true);
      for (const s of c.secundarios ?? []) expect(ids.has(s)).toBe(true);
    }
  });
});
