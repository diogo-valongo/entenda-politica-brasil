import { describe, expect, it } from "vitest";

import { montarMensagem } from "@/lib/mensagem";

describe("modelo de mensagem", () => {
  it("monta assunto e texto com os dados preenchidos", () => {
    const { assunto, corpo } = montarMensagem({
      destinatario: "Ana Exemplo",
      nome: "João",
      cidade: "Recife (PE)",
      proposta: "PL 10/2025",
      posicao: "contra",
      motivo: "",
    });
    expect(assunto).toBe("Votar contra: PL 10/2025");
    expect(corpo).toContain("Prezado(a) Ana Exemplo,");
    expect(corpo).toContain("sou eleitor(a) em Recife (PE).");
    expect(corpo).toContain("Peço que vote contra a proposta PL 10/2025.");
    expect(corpo).not.toMatch(/\n\n\n/);
  });

  it("deixa marcadores onde falta informação", () => {
    const { corpo } = montarMensagem({ destinatario: "", nome: "", cidade: "", proposta: "", posicao: "apoiar", motivo: "" });
    expect(corpo).toContain("[seu nome]");
    expect(corpo).toContain("[sigla, número e ano da proposta]");
  });
});
