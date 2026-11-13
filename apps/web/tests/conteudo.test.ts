import { describe, expect, it } from "vitest";

import { COMPONENTES, listarPaginas, separarFrontmatter, separarSecoes } from "@/lib/conteudo";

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

  it("numera a trilha sem buracos e deixa a página em destaque fora dela", () => {
    const paginas = listarPaginas();
    const destaques = paginas.filter((p) => p.destaque);
    expect(destaques.map((p) => p.slug)).toEqual(["seu-papel"]);
    expect(destaques[0].numero).toBeNull();
    expect(paginas[0].slug).toBe("seu-papel");
    const trilha = paginas.filter((p) => !p.destaque);
    expect(trilha.map((p) => p.numero)).toEqual(trilha.map((_, i) => i + 1));
  });

  it("separa seções numeradas e componentes", () => {
    const { introducao, secoes } = separarSecoes(
      "<p>Oi</p><h2>1. Sigilo além do necessário</h2><p>a</p><!-- componente:fluxo-tramitacao --><p>b</p><h2>Legislativo</h2>",
    );
    expect(introducao).toEqual([{ html: "<p>Oi</p>" }]);
    expect(secoes[0]).toMatchObject({ id: "sigilo-alem-do-necessario", numero: "1", titulo: "Sigilo além do necessário" });
    expect(secoes[0].partes).toEqual([{ html: "<p>a</p>" }, { componente: "fluxo-tramitacao" }, { html: "<p>b</p>" }]);
    expect(secoes[1]).toMatchObject({ classe: "legislativo", partes: [] });
  });

  it("os marcadores do Markdown só chamam componentes que existem", () => {
    const usados = listarPaginas().flatMap((p) =>
      [p.introducao, ...p.secoes.map((s) => s.partes)].flat().flatMap((parte) => ("componente" in parte ? [parte.componente] : [])),
    );
    expect(usados).toEqual(expect.arrayContaining(["fluxo-tramitacao", "freios-contrapesos"]));
    for (const nome of usados) expect(COMPONENTES).toContain(nome);
  });
});

describe("página de transparência", () => {
  it("o quadro dos sete motivos aponta para seções que existem, na mesma ordem", async () => {
    const { MOTIVOS } = await import("@/lib/transparencia");
    const pagina = listarPaginas().find((p) => p.slug === "transparencia-prejudicada");
    const numeradas = pagina!.secoes.filter((s) => s.numero).map((s) => s.id);
    expect(MOTIVOS.map((m) => m.id)).toEqual(numeradas);
  });

  it("destaca as notas do site, do cidadão e a indicação do Politicômetro", async () => {
    const { destacarNotas } = await import("@/lib/conteudo");
    expect(destacarNotas("<p><strong>O que você pode fazer:</strong> recorra.</p>")).toBe(
      '<p class="nota-cidadao"><strong>O que você pode fazer:</strong> recorra.</p>',
    );
    expect(destacarNotas("<p><strong>Veja também no Politicômetro:</strong> busque.</p>")).toBe(
      '<p class="nota-externa"><strong>Veja também no Politicômetro:</strong> busque.</p>',
    );
  });
});
