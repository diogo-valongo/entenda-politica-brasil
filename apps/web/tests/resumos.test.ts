import { describe, expect, it } from "vitest";

import { carregarProjetos } from "@/lib/projetos";
import { resumoDe } from "@/lib/resumos";
import type { Proposicao, ResumoProjeto } from "@/lib/tipos";

const prop = (ementa: string): Proposicao => ({
  chave: "PL-10-2025",
  sigla: "PL",
  numero: 10,
  ano: 2025,
  ementa,
  categoria: "legislativa",
  situacao: null,
  ids_externos: {},
});

const resumo: ResumoProjeto = {
  em_uma_frase: "Faz algo.",
  o_que_muda: ["Uma coisa."],
  quem_e_afetado: "Todo mundo.",
  termos: [],
  ementa: "Altera a Lei nº 1.",
  base: "ementa",
  url_texto: null,
  modelo: "teste",
  gerado_em: "2026-10-27",
};

describe("resumos", () => {
  it("mostra o resumo feito a partir da ementa atual", () => {
    expect(resumoDe(prop(" Altera a Lei nº 1. "), { "PL-10-2025": resumo })).toBe(resumo);
  });

  it("esconde o resumo quando a ementa oficial mudou", () => {
    expect(resumoDe(prop("Altera a Lei nº 2."), { "PL-10-2025": resumo })).toBeNull();
    expect(resumoDe(prop("Altera a Lei nº 1."), {})).toBeNull();
  });

  it("usa os resumos de exemplo sem coleta real", () => {
    const pec = carregarProjetos().proposicoes.find((p) => p.chave === "PEC-1-2025")!;
    expect(resumoDe(pec)?.base).toBe("ementa");
  });
});
