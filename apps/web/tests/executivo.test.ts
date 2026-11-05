import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  agruparExecutivo,
  agruparPorArea,
  areaDe,
  carregarChefia,
  completarComChefia,
  nomeCurto,
  semMinistro,
} from "@/lib/executivo";
import type { OrgaoExecutivo } from "@/lib/tipos";

const o = (codigo: string, nome: string, tipo: OrgaoExecutivo["tipo"]): OrgaoExecutivo => ({
  codigo,
  sigla: codigo,
  nome,
  tipo,
  url: `u/${codigo}`,
});

describe("executivo", () => {
  it("separa Presidência, órgãos da Presidência e ministérios em ordem alfabética", () => {
    const g = agruparExecutivo([
      o("3", "Ministério dos Transportes", "ministerio"),
      o("1", "Presidência da República", "presidencia"),
      o("4", "Ministério da Saúde", "ministerio"),
      o("2", "Casa Civil da Presidência da República", "orgao_presidencia"),
    ]);
    expect(g.presidencia?.codigo).toBe("1");
    expect(g.orgaosPresidencia.map((x) => x.codigo)).toEqual(["2"]);
    expect(g.ministerios.map((x) => x.codigo)).toEqual(["4", "3"]);
  });

  it("encurta nomes para os cartões", () => {
    expect(nomeCurto("Ministério da Saúde")).toBe("Saúde");
    expect(nomeCurto("Ministério de Minas e Energia")).toBe("Minas e Energia");
    expect(nomeCurto("Casa Civil da Presidência da República")).toBe("Casa Civil");
    expect(nomeCurto("Controladoria-Geral da União")).toBe("Controladoria-Geral da União");
  });
});

describe("executivo por área e chefia", () => {
  it("põe cada ministério real numa área, sem sobrar nenhum em Outras áreas", () => {
    const nomes = [
      "Ministério da Agricultura e Pecuária", "Ministério das Cidades",
      "Ministério da Ciência, Tecnologia e Inovação", "Ministério das Comunicações",
      "Ministério da Cultura", "Ministério da Defesa",
      "Ministério do Desenvolvimento Agrário e Agricultura Familiar",
      "Ministério do Desenvolvimento e Assistência Social, Família e Combate à Fome",
      "Ministério do Desenvolvimento, Indústria, Comércio e Serviços",
      "Ministério dos Direitos Humanos e da Cidadania", "Ministério da Educação",
      "Ministério do Empreendedorismo, da Microempresa e da Empresa de Pequeno Porte",
      "Ministério do Esporte", "Ministério da Fazenda",
      "Ministério da Gestão e da Inovação em Serviços Públicos", "Ministério da Igualdade Racial",
      "Ministério da Integração e do Desenvolvimento Regional",
      "Ministério da Justiça e Segurança Pública", "Ministério do Meio Ambiente e Mudança do Clima",
      "Ministério de Minas e Energia", "Ministério das Mulheres", "Ministério da Pesca e Aquicultura",
      "Ministério do Planejamento e Orçamento", "Ministério de Portos e Aeroportos",
      "Ministério dos Povos Indígenas", "Ministério da Previdência Social",
      "Ministério das Relações Exteriores", "Ministério da Saúde", "Ministério do Trabalho e Emprego",
      "Ministério dos Transportes", "Ministério do Turismo",
    ];
    const sem = nomes.filter((n) => areaDe(n) === "outras");
    expect(sem).toEqual([]);
    expect(areaDe("Ministério do Desenvolvimento Agrário e Agricultura Familiar")).toBe("campo");
    expect(areaDe("Ministério do Desenvolvimento, Indústria, Comércio e Serviços")).toBe("economia");
    const areas = agruparPorArea(nomes.map((n, i) => o(String(i), n, "ministerio")));
    expect(areas.reduce((s, a) => s + a.ministerios.length, 0)).toBe(nomes.length);
  });

  it("a cópia conferida traz presidente e vice, e o vice chefia a Vice-Presidência", () => {
    const chefia = carregarChefia(path.resolve(__dirname, "../../../content/executivo/governo.json"));
    expect(chefia?.presidente.nome).toBeTruthy();
    expect(chefia?.vice.nome).toBeTruthy();
    const [vpr, gp] = completarComChefia(
      [o("1", "Vice-Presidência da República", "orgao_presidencia"), o("2", "Gabinete Pessoal do Presidente da República", "orgao_presidencia")],
      chefia,
    );
    expect(vpr.titular?.nome).toBe(chefia?.vice.nome);
    expect(gp.titular).toBeUndefined();
    expect(semMinistro(gp)).toBe(true);
  });
});
