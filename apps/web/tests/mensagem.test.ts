import { describe, expect, it } from "vitest";

import { montarMensagem, POSICOES, type Posicao } from "@/lib/mensagem";

const base = { destinatario: "Ana Exemplo", nome: "João", cidade: "Recife (PE)", proposta: "PL 10/2025", motivo: "" };

describe("modelo de mensagem", () => {
  it("monta assunto e texto com os dados preenchidos", () => {
    const { assunto, corpo } = montarMensagem({ ...base, posicao: "contra" });
    expect(assunto).toBe("Peço seu voto contra: PL 10/2025");
    expect(corpo).toContain("Prezado(a) Ana Exemplo,");
    expect(corpo).toContain("sou eleitor(a) em Recife (PE).");
    expect(corpo).toContain("Sou contra a proposta PL 10/2025 e escrevo para pedir que vote contra ela.");
    expect(corpo).not.toMatch(/\n\n\n/);
  });

  it("usa um texto diferente para cada pedido", () => {
    const posicoes = Object.keys(POSICOES) as Posicao[];
    const corpos = posicoes.map((posicao) => montarMensagem({ ...base, posicao }).corpo);
    const assuntos = posicoes.map((posicao) => montarMensagem({ ...base, posicao }).assunto);
    expect(new Set(corpos).size).toBe(posicoes.length);
    expect(new Set(assuntos).size).toBe(posicoes.length);
    // Só quem pede explicação pergunta pelo voto já dado; quem pede pauta não pergunta pelo voto.
    expect(montarMensagem({ ...base, posicao: "pautar" }).corpo).not.toMatch(/vote a favor|vote contra/);
    expect(montarMensagem({ ...base, posicao: "explicar" }).corpo).toContain("como votou ou pretende votar");
  });

  it("encaixa o motivo na frase do pedido", () => {
    const { corpo } = montarMensagem({ ...base, posicao: "contra", motivo: "Porque Prejudica os aposentados" });
    expect(corpo).toContain("Sou contra porque prejudica os aposentados.");
    expect(corpo).not.toMatch(/\n\n\n/);
  });

  it("deixa marcadores onde falta informação", () => {
    const { corpo } = montarMensagem({ destinatario: "", nome: "", cidade: "", proposta: "", posicao: "apoiar", motivo: "" });
    expect(corpo).toContain("[seu nome]");
    expect(corpo).toContain("[sigla, número e ano da proposta]");
  });
});
