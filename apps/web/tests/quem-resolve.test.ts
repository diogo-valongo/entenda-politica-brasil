import { describe, expect, it } from "vitest";

import { ESFERAS, PROBLEMAS } from "@/lib/quem-resolve";

describe("quem resolve", () => {
  it("cada problema tem esfera conhecida, id único e por onde começar", () => {
    expect(new Set(PROBLEMAS.map((p) => p.id)).size).toBe(PROBLEMAS.length);
    for (const p of PROBLEMAS) {
      expect(ESFERAS[p.esfera]).toBeDefined();
      expect(p.onde.length).toBeGreaterThan(10);
    }
  });

  it("mostra as três esferas", () => {
    expect(new Set(PROBLEMAS.map((p) => p.esfera))).toEqual(new Set(["municipio", "estado", "uniao"]));
  });
});
