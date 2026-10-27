import { describe, expect, it } from "vitest";

import { listarPaginas, separarFrontmatter } from "@/lib/conteudo";

describe("conteúdo de Aprenda", () => {
  it("lê o frontmatter", () => {
    const { dados, corpo } = separarFrontmatter("---\ntitulo: Teste: com dois pontos\nordem: 2\n---\n# Oi\n");
    expect(dados).toEqual({ titulo: "Teste: com dois pontos", ordem: "2" });
    expect(corpo).toBe("# Oi\n");
  });

  it("todas as páginas têm título e resumo, em ordem", () => {
    const paginas = listarPaginas();
    expect(paginas.length).toBeGreaterThanOrEqual(3);
    for (const p of paginas) {
      expect(p.titulo).not.toMatch(/\.md$/);
      expect(p.resumo.length).toBeGreaterThan(20);
      expect(p.html).not.toMatch(/^<h1/);
    }
    expect(paginas.map((p) => p.ordem)).toEqual([...paginas.map((p) => p.ordem)].sort((a, b) => a - b));
  });
});
