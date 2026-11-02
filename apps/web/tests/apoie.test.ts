import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { apoioAtivo, carregarApoio, crc16, payloadPix } from "@/lib/apoie";

function arquivo(dados: unknown): string {
  const f = path.join(mkdtempSync(path.join(tmpdir(), "apoie-")), "apoie.json");
  writeFileSync(f, JSON.stringify(dados));
  return f;
}

describe("apoie", () => {
  it("CRC16/CCITT-FALSE confere com o valor de referência", () => {
    expect(crc16("123456789")).toBe("29B1");
  });

  it("monta o Pix copia e cola com nome sem acento e CRC no fim", () => {
    const codigo = payloadPix({ chave: "123e4567-e89b-12d3-a456-426614174000", nome: "Diogo Valongo Ação", cidade: "Belo Horizonte" });
    expect(codigo.startsWith("000201")).toBe(true);
    expect(codigo).toContain("0014br.gov.bcb.pix0136123e4567-e89b-12d3-a456-426614174000");
    expect(codigo).toContain("5918DIOGO VALONGO ACAO");
    expect(codigo).toContain("6014BELO HORIZONTE");
    const semCrc = codigo.slice(0, -4);
    expect(semCrc.endsWith("6304")).toBe(true);
    expect(codigo.slice(-4)).toBe(crc16(semCrc));
  });

  it("fica desligado sem chave e ignora links que não são https", () => {
    const apoio = carregarApoio(arquivo({ pix: { chave: " " }, mensal: { url: "http://x" } }));
    expect(apoioAtivo(apoio)).toBe(false);
    expect(apoioAtivo(carregarApoio("/nao/existe.json"))).toBe(false);
  });

  it("liga com chave Pix preenchida", () => {
    const apoio = carregarApoio(arquivo({ pix: { chave: "abc", nome: "", cidade: "" }, mensal: { servico: "Apoia.se", url: "https://apoia.se/x" } }));
    expect(apoio.pix?.chave).toBe("abc");
    expect(apoio.mensal?.servico).toBe("Apoia.se");
  });
});
