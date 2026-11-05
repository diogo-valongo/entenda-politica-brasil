/**
 * Dados do mapa do poder lidos no servidor, na hora do build. Só os campos que
 * o mapa usa vão para o navegador.
 */
import type { PessoaMapa } from "@/components/MapaPoder";

import { contarPartidos } from "./congresso";
import { carregarBase } from "./dados";
import type { Casa } from "./tipos";

export function pessoasDaCasa(casa: Casa): PessoaMapa[] {
  return carregarBase()
    .parlamentares.filter((p) => p.fonte === casa)
    .map((p) => ({
      fonte: p.fonte,
      id_externo: p.id_externo,
      nome_publico: p.nome_publico,
      nome_civil: p.nome_civil,
      partido: p.partido,
      uf: p.uf,
      slugSite: p.slugSite,
      url_foto: p.url_foto,
    }));
}

export interface ResumoCasa {
  total: number;
  partidos: { sigla: string; total: number }[];
}

export function resumoCasa(casa: Casa): ResumoCasa {
  const daCasa = carregarBase().parlamentares.filter((p) => p.fonte === casa);
  return { total: daCasa.length, partidos: contarPartidos(daCasa) };
}
