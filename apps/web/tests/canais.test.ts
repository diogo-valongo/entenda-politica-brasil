import { describe, expect, it } from "vitest";

import { ORDEM_OBJETIVOS, ORGAOS, filtrarCanais, linkTelefone } from "@/lib/canais";

describe("canais oficiais", () => {
  it("todo canal tem link ou telefone, e links externos são https", () => {
    for (const o of ORGAOS) {
      for (const c of o.canais) {
        expect(c.url || c.telefone, c.nome).toBeTruthy();
        if (c.url && !c.url.startsWith("/")) expect(c.url, c.nome).toMatch(/^https:\/\//);
        expect(c.objetivos.length, c.nome).toBeGreaterThan(0);
      }
    }
  });

  it("cada objetivo tem pelo menos um canal", () => {
    for (const obj of ORDEM_OBJETIVOS) expect(filtrarCanais(obj).length, obj).toBeGreaterThan(0);
  });

  it("filtra canais e tira órgãos sem nenhum canal", () => {
    const propor = filtrarCanais("propor");
    expect(propor.map((o) => o.id)).toEqual(["camara", "senado"]);
    expect(propor.every((o) => o.canais.every((c) => c.objetivos.includes("propor")))).toBe(true);
    expect(filtrarCanais(null)).toBe(ORGAOS);
  });

  it("monta link de telefone só com dígitos", () => {
    expect(linkTelefone("0800 0 619 619")).toBe("tel:08000619619");
  });
});
