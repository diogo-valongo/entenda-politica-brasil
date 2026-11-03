import { describe, expect, it } from "vitest";

import { classeDoTermo, marcarEntidades } from "@/lib/entidades";

describe("marcação de entidades", () => {
  it("marca o termo mais longo e diz quais classes apareceram", () => {
    const { html, classes } = marcarEntidades("<p>A Câmara dos Deputados e o STF.</p>");
    expect(html).toContain('<span class="ent ent-camara" title="Câmara: Câmara dos Deputados: 513 deputados, representa a população">Câmara dos Deputados</span>');
    expect(html).toContain('class="ent ent-judiciario"');
    expect(classes).toEqual(["camara", "judiciario"]);
  });

  it("não confunde a Câmara de Vereadores com a Câmara dos Deputados", () => {
    expect(marcarEntidades("<p>Câmara de Vereadores</p>").classes).toEqual(["legislativo"]);
    expect(marcarEntidades("<p>a Câmara Municipal e os vereadores</p>").classes).toEqual(["legislativo"]);
  });

  it("transforma siglas de proposição em abbr", () => {
    expect(marcarEntidades("<td>PEC</td>").html).toBe('<td><abbr class="sigla" title="Proposta de emenda à Constituição">PEC</abbr></td>');
  });

  it("não mexe em links, títulos, atributos nem pedaços de palavra", () => {
    const entrada = '<h2>Senado</h2><p><a href="/x" title="Senado">Senado</a> Senadoria PLPs</p>';
    expect(marcarEntidades(entrada)).toEqual({ html: entrada, classes: [] });
  });

  it("reconhece títulos que são uma entidade", () => {
    expect(classeDoTermo(" Judiciário ")).toBe("judiciario");
    expect(classeDoTermo("Quem fiscaliza")).toBeUndefined();
  });
});

describe("repetição", () => {
  it("marca cada termo uma vez por parágrafo", () => {
    const { html } = marcarEntidades("<p>STF e STF</p><p>STF</p>");
    expect(html.match(/ent-judiciario/g)).toHaveLength(2);
  });
});
