import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { pastaDados } from "./dados";
import type { Casa, ResumoEmendas } from "./tipos";

interface BaseEmendas {
  pessoas: Record<string, ResumoEmendas>;
  coletadoEm: string | null;
}

let cache: BaseEmendas | null = null;

export function carregarEmendas(): BaseEmendas {
  if (cache) return cache;
  const pasta = pastaDados();
  const arquivo = path.join(pasta, "emendas.json");
  const metaArq = path.join(pasta, "emendas.meta.json");
  const dados = existsSync(arquivo) ? JSON.parse(readFileSync(arquivo, "utf-8")) : { pessoas: {} };
  const meta = existsSync(metaArq) ? JSON.parse(readFileSync(metaArq, "utf-8")) : {};
  cache = { pessoas: dados.pessoas ?? {}, coletadoEm: meta.coletado_em ?? null };
  return cache;
}

export function emendasDe(casa: Casa, id: string): ResumoEmendas | null {
  return carregarEmendas().pessoas[`${casa}:${id}`] ?? null;
}

/** Parte do valor empenhado que já foi paga, em porcentagem inteira. */
export function percentualPago(v: { empenhado: number; pago: number }): number | null {
  return v.empenhado > 0 ? Math.round((100 * v.pago) / v.empenhado) : null;
}

/** "Emenda Individual - Transferências Especiais" vira "Transferências especiais". */
export function tipoCurto(tipo: string): string {
  const resto = tipo.replace(/^Emenda Individual\s*-\s*/i, "").trim();
  return resto ? resto[0].toUpperCase() + resto.slice(1).toLowerCase() : tipo;
}

export const FONTE_EMENDAS = {
  nome: "Emendas parlamentares, Portal da Transparência (CGU)",
  url: "https://portaldatransparencia.gov.br/download-de-dados/emendas-parlamentares",
};
