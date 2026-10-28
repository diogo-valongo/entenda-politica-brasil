import { describe, expect, it } from "vitest";

import { carregarPauta } from "@/lib/pauta";

describe("pauta do Plenário", () => {
  it("lê as sessões e liga os itens às páginas de projetos do site", () => {
    const { sessoes, coletadoEm } = carregarPauta();
    expect(sessoes.length).toBeGreaterThan(0);
    expect(coletadoEm).not.toBeNull();
    const itens = sessoes.flatMap((s) => s.itens);
    expect(itens.find((i) => i.titulo === "PL 10/2025")?.paginaSite).toBe("/projetos/pl-10-2025/");
    expect(itens.find((i) => i.titulo === "PL 20/2025")?.paginaSite).toBeUndefined();
  });
});
