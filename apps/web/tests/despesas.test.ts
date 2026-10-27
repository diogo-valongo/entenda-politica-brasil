import { describe, expect, it } from "vitest";

import { barrasMensais, despesasDe } from "@/lib/despesas";

describe("despesas", () => {
  it("ordena os meses e calcula a fração do maior mês", () => {
    const b = barrasMensais({ "2025-02": 50, "2025-01": 100, "2025-03": -10 });
    expect(b.map((x) => x.mes)).toEqual(["2025-01", "2025-02", "2025-03"]);
    expect(b.map((x) => x.fracao)).toEqual([1, 0.5, 0]);
  });

  it("lê o resumo dos dados de exemplo pelo id da Casa", () => {
    const r = despesasDe("camara", "900100");
    expect(r).not.toBeNull();
    expect(r!.total).toBeCloseTo(Object.values(r!.por_ano).reduce((a, b) => a + b, 0), 1);
    expect(despesasDe("camara", "nao-existe")).toBeNull();
  });
});
