import { describe, expect, it } from "vitest";

import { percentualPago, tipoCurto } from "@/lib/emendas";

describe("emendas", () => {
  it("calcula a parte paga do empenhado", () => {
    expect(percentualPago({ empenhado: 200, pago: 50 })).toBe(25);
    expect(percentualPago({ empenhado: 0, pago: 0 })).toBeNull();
  });

  it("encurta o tipo de emenda individual", () => {
    expect(tipoCurto("Emenda Individual - Transferências Especiais")).toBe("Transferências especiais");
    expect(tipoCurto("Emenda Individual - Transferências com Finalidade Definida")).toBe(
      "Transferências com finalidade definida",
    );
    expect(tipoCurto("Emenda de Bancada")).toBe("Emenda de bancada");
  });
});
