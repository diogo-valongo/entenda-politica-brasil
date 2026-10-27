import { describe, expect, it } from "vitest";

import {
  autoria,
  autoriaCurta,
  carregarProjetos,
  placar,
  porPartido,
  rotulo,
  slugProposicao,
  statusDe,
  votacoesDecisivas,
  votosDaPessoa,
} from "@/lib/projetos";
import type { Proposicao, Votacao, Voto } from "@/lib/tipos";

const voto = (id: string, partido: string | null, v: string, nome = `P${id}`): Voto => ({
  id_parlamentar: id,
  nome,
  partido,
  uf: "SP",
  voto: v,
});

const prop = (situacao: string | null): Proposicao => ({
  chave: "PEC-1-2025",
  sigla: "PEC",
  numero: 1,
  ano: 2025,
  ementa: "",
  categoria: "constitucional",
  situacao,
  ids_externos: {},
});

describe("projetos", () => {
  it("formata rótulo e slug", () => {
    expect(rotulo(prop(null))).toBe("PEC 1/2025");
    expect(slugProposicao("PEC-1-2025")).toBe("pec-1-2025");
  });

  it("traduz a situação oficial em status", () => {
    expect(statusDe(prop("Transformada em Norma Jurídica"))).toBe("concluido");
    expect(statusDe(prop("Arquivada"))).toBe("concluido");
    expect(statusDe(prop("Aguardando Deliberação"))).toBe("em_andamento");
    expect(statusDe(prop(null))).toBe("em_andamento");
  });

  it("conta o placar separando Sim, Não e outros", () => {
    const v = { votos: [voto("1", "A", "Sim"), voto("2", "A", "Não"), voto("3", "B", "Obstrução")] };
    expect(placar(v as Votacao)).toEqual({ sim: 1, nao: 1, outros: 1 });
  });

  it("agrupa por partido, maior primeiro, e nomes em ordem", () => {
    const grupos = porPartido([
      voto("1", "B", "Sim", "Zé"),
      voto("2", "A", "Sim"),
      voto("3", "B", "Sim", "Ana"),
      voto("4", null, "Sim"),
    ]);
    expect(grupos.map((g) => g.partido)).toEqual(["B", "A", "Sem partido"]);
    expect(grupos[0].votos.map((v) => v.nome)).toEqual(["Ana", "Zé"]);
  });

  it("usa só a votação de mérito mais recente de cada Casa (dados de exemplo)", () => {
    const pec = votacoesDecisivas("PEC-1-2025");
    expect(pec.map((v) => v.casa).sort()).toEqual(["camara", "senado"]);
    expect(pec.find((v) => v.casa === "camara")!.descricao).toMatch(/segundo turno/);
    const pl = votacoesDecisivas("PL-10-2025");
    expect(pl).toHaveLength(1);
    expect(pl[0].merito).toBe(true);
  });

  it("lista os votos de uma pessoa só em votações de mérito", () => {
    const { votacoes } = carregarProjetos();
    const id = votacoes.find((v) => v.casa === "camara")!.votos[0].id_parlamentar;
    const lista = votosDaPessoa("camara", id);
    expect(lista.length).toBeGreaterThan(0);
    expect(lista.every((x) => x.votacao.merito)).toBe(true);
  });
});

describe("autoria", () => {
  const pec = () => carregarProjetos().proposicoes.find((p) => p.chave === "PEC-1-2025")!;

  it("liga autores em exercício ao perfil, com partido e UF", () => {
    const { principais, outros } = autoria(pec());
    expect(principais[0]).toMatchObject({ nome: "Ana Exemplo", detalhe: "AAA-RJ" });
    expect(principais[0].href).toMatch(/^\/pessoa\/ana-exemplo/);
    expect(outros).toBe(169);
    expect(autoriaCurta(pec())).toBe("Ana Exemplo (AAA-RJ) e mais 1");
  });

  it("mostra o tipo quando o autor é um órgão e nada quando não há autor", () => {
    const plp = carregarProjetos().proposicoes.find((p) => p.chave === "PLP-5-2025")!;
    expect(autoriaCurta(plp)).toBe("Poder Executivo (Órgão do Poder Executivo)");
    expect(autoriaCurta(prop(null))).toBeNull();
  });
});
