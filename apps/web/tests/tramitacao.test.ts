import { describe, expect, it } from "vitest";

import { casaDaEtapa, FLUXOS, textoPorCasa } from "@/lib/tramitacao";

describe("fluxos de tramitação", () => {
  it("cada tipo tem etapas com id único e resultado", () => {
    for (const f of FLUXOS) {
      expect(f.etapas.length).toBeGreaterThanOrEqual(4);
      expect(new Set(f.etapas.map((e) => e.id)).size).toBe(f.etapas.length);
      expect(f.resultado).not.toBe("");
    }
    expect(FLUXOS.map((f) => f.sigla)).toEqual(["PL", "PLP", "PEC", "MPV", "PLN"]);
  });

  it("a Casa revisora é a outra Casa", () => {
    expect(casaDaEtapa("revisora", "camara")).toBe("senado");
    expect(casaDaEtapa("origem", "senado")).toBe("senado");
  });

  it("os votos da PEC mudam com a Casa", () => {
    const pec = FLUXOS.find((f) => f.sigla === "PEC")!;
    const turno = pec.etapas.find((e) => e.id === "turno1")!;
    expect(textoPorCasa(turno.votos, turno.onde, "camara")).toMatch(/308 deputados/);
    expect(textoPorCasa(turno.votos, turno.onde, "senado")).toMatch(/49 senadores/);
    const revisora = pec.etapas.find((e) => e.id === "revisora")!;
    expect(textoPorCasa(revisora.votos, revisora.onde, "camara")).toMatch(/49 senadores/);
  });

  it("só PL, PLP e PEC podem começar no Senado", () => {
    expect(FLUXOS.filter((f) => f.escolheOrigem).map((f) => f.sigla)).toEqual(["PL", "PLP", "PEC"]);
  });
});
