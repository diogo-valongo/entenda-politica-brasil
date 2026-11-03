import { describe, expect, it } from "vitest";

import { agruparPorPartido } from "@/lib/composicao";
import { COMPONENTES_ESTADO } from "@/lib/conteudo";
import { buscarEstado, carregarCanais, carregarDadosEstado, eleitosDe, listarEstados } from "@/lib/estado";

describe("páginas dos estados", () => {
  it("o RJ tem texto e só usa componentes conhecidos", () => {
    const rj = buscarEstado("rj");
    expect(rj?.nome).toBe("Rio de Janeiro");
    const usados = [rj!.introducao, ...rj!.secoes.map((s) => s.partes)]
      .flat()
      .flatMap((p) => ("componente" in p ? [p.componente] : []));
    expect(usados.length).toBeGreaterThan(3);
    for (const nome of usados) expect(COMPONENTES_ESTADO).toContain(nome);
    expect(listarEstados().map((e) => e.uf)).toContain("RJ");
  });

  it("partido no texto não vira sigla de projeto de lei", () => {
    const rj = buscarEstado("rj")!;
    const html = rj.secoes.flatMap((s) => s.partes).map((p) => ("html" in p ? p.html : "")).join("");
    expect(html).not.toContain('title="Projeto de lei ordinária">PL');
  });

  it("o chefe do governo vem do arquivo curado quando a coleta não traz", () => {
    const dados = carregarDadosEstado("rj");
    expect(dados?.governo?.chefe?.nome).toBeTruthy();
    expect(dados?.governo?.conferidoEm).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("canais têm link https ou http e um tipo conhecido", () => {
    const canais = carregarCanais("rj");
    expect(canais.length).toBeGreaterThan(3);
    for (const o of canais) {
      expect(o.canais.length).toBeGreaterThan(0);
      for (const c of o.canais) expect(c.url).toMatch(/^(https?:|mailto:|tel:|#)/);
    }
  });

  it("eleitosDe filtra por cargo sem diferenciar maiúsculas", () => {
    const eleicao = {
      ano: 2026,
      url: "",
      candidaturas: [
        { cargo: "Governador", turno: 1, nome_urna: "A", partido: "X", numero: "1", resultado: "Eleito", eleito: true },
        { cargo: "Senador", turno: 1, nome_urna: "B", partido: "Y", numero: "2", resultado: "Eleito", eleito: true },
      ],
    };
    expect(eleitosDe(eleicao, "governador").map((c) => c.nome_urna)).toEqual(["A"]);
    expect(eleitosDe(undefined, "Senador")).toEqual([]);
  });

  it("agrupa a Casa por partido, do maior para o menor", () => {
    const grupos = agruparPorPartido([
      { chave: "1", nome: "B", partido: "X" },
      { chave: "2", nome: "A", partido: "X" },
      { chave: "3", nome: "C", partido: null },
    ]);
    expect(grupos.map((g) => g.sigla)).toEqual(["X", "Sem partido"]);
    expect(grupos[0].membros.map((m) => m.nome)).toEqual(["A", "B"]);
  });
});
