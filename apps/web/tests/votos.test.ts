import { describe, expect, it } from "vitest";

import { intencoesPara, legendaVotos, mensagemSobreVoto, orientacaoDoPartido, significadoVoto } from "@/lib/votos";

const voto = {
  destinatario: "Ana Exemplo",
  cargo: "Senador",
  proposta: "PLP 186/2026",
  ementa: "Institui regras fictícias para o teste.",
  data: "2026-10-15",
  casa: "senado" as const,
  voto: "Não",
};
const eu = { nome: "João", cidade: "Niterói (RJ)", motivo: "" };

describe("significado dos votos", () => {
  it("traduz as siglas do Senado e os valores da Câmara", () => {
    expect(significadoVoto("P-NRV").classe).toBe("presente");
    expect(significadoVoto("NCom").classe).toBe("ausente");
    expect(significadoVoto("AP").classe).toBe("justificado");
    expect(significadoVoto("Presidente (art. 51 RISF)").classe).toBe("presidindo");
    expect(significadoVoto("Artigo 17").classe).toBe("presidindo");
    expect(significadoVoto("Obstrução").classe).toBe("absteve");
  });

  it("mostra um código desconhecido como veio, avisando que não está traduzido", () => {
    const s = significadoVoto("XYZ", "senado");
    expect(s.rotulo).toBe("XYZ");
    expect(s.classe).toBe("outro");
    expect(s.explicacao).toContain("Senado");
  });

  it("legenda só com os códigos presentes, sem repetir, na ordem certa", () => {
    const l = legendaVotos([{ voto: "NCom" }, { voto: "Sim" }, { voto: "Sim" }, { voto: "Não" }]);
    expect(l.map((s) => s.rotulo)).toEqual(["Sim", "Não", "NCom"]);
  });
});

describe("orientação do partido", () => {
  it("acha o partido sozinho ou dentro de uma federação", () => {
    expect(orientacaoDoPartido({ PL: "Não", Governo: "Sim" }, "PL")).toBe("Não");
    expect(orientacaoDoPartido({ "Fdr PT-PCdoB-PV": "Sim" }, "PCdoB")).toBe("Sim");
    expect(orientacaoDoPartido({ PL: "Não" }, "PT")).toBeNull();
    expect(orientacaoDoPartido({ PL: "Não" }, null)).toBeNull();
  });
});

describe("mensagem sobre um voto", () => {
  it("oferece intenções que combinam com o voto", () => {
    expect(intencoesPara("sim")).toContain("agradecer");
    expect(intencoesPara("ausente")[0]).toBe("presenca");
    expect(intencoesPara("justificado")).toEqual(["posicao"]);
  });

  it("conta o fato do voto e usa o texto da intenção", () => {
    const { assunto, corpo } = mensagemSobreVoto(voto, "discordar", eu);
    expect(assunto).toBe("Discordo do seu voto: PLP 186/2026");
    expect(corpo).toContain("Prezado(a) Senador(a) Ana Exemplo,");
    expect(corpo).toContain("Em 15/10/2026, no Senado, na votação da proposta PLP 186/2026, o(a) senhor(a) votou Não.");
    expect(corpo).toContain("Respeitosamente, discordo do seu voto.");
    expect(corpo).not.toMatch(/\n\n\n/);
  });

  it("descreve ausência e encaixa o motivo depois de 'porque'", () => {
    const { corpo } = mensagemSobreVoto({ ...voto, voto: "NCom" }, "presenca", { ...eu, motivo: "Era decisiva" });
    expect(corpo).toContain("não compareceu à votação");
    expect(corpo).toContain("Isso me preocupa porque era decisiva.");
  });

  it("deixa marcadores quando faltam nome e cidade", () => {
    const { corpo } = mensagemSobreVoto({ ...voto, voto: "LS" }, "posicao", { nome: "", cidade: "", motivo: "" });
    expect(corpo).toContain("[seu nome]");
    expect(corpo).toContain("[sua cidade e estado]");
    expect(corpo).toContain("ausência registrada como licença saúde");
  });
});
