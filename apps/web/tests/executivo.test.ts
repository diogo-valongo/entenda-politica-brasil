import { describe, expect, it } from "vitest";

import { agruparExecutivo, nomeCurto } from "@/lib/executivo";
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
