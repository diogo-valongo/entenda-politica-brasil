import { describe, expect, it } from "vitest";

import { anosNaPolitica, evolucaoBens, rotuloResultado, sancaoVigente } from "@/lib/tse";
import type { ResumoTse } from "@/lib/tipos";

describe("tse", () => {
  it("conta os anos desde a primeira candidatura", () => {
    const r = { primeira_candidatura: 2008 } as ResumoTse;
    expect(anosNaPolitica(r, new Date("2026-10-28T00:00:00Z"))).toBe(18);
  });

  it("compara a primeira e a última declaração de bens", () => {
    const b = { por_ano: { "2022": 300, "2014": 100, "2018": 200 }, ultimo_ano: 2022, itens_total: 0, itens: [] };
    expect(evolucaoBens(b)).toEqual({ de: 2014, ate: 2022, inicial: 100, final: 300 });
    expect(evolucaoBens({ ...b, por_ano: { "2022": 300 } })).toBeNull();
  });

  it("mostra o detalhe da eleição pelo quociente partidário", () => {
    expect(rotuloResultado("Eleito por qp", true)).toBe("Eleito (pelo quociente partidário)");
    expect(rotuloResultado("Eleito por média", true)).toBe("Eleito (pela média)");
    expect(rotuloResultado("Eleito", true)).toBe("Eleito");
    expect(rotuloResultado("Suplente", false)).toBe("Suplente");
    expect(rotuloResultado(null, false)).toBe("Sem resultado");
  });

  it("diz se a sanção ainda vale", () => {
    const hoje = new Date("2026-10-28T00:00:00Z");
    expect(sancaoVigente({ fim: "19/04/2027" }, hoje)).toBe(true);
    expect(sancaoVigente({ fim: "01/01/2012" }, hoje)).toBe(false);
    expect(sancaoVigente({ fim: null }, hoje)).toBe(true);
  });
});
