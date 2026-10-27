import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { pastaDados } from "./dados";
import type { Casa, ResumoDespesas } from "./tipos";

interface BaseDespesas {
  pessoas: Record<string, ResumoDespesas>;
  medianas: Record<Casa, Record<string, number>>;
  anos: number[];
  coletadoEm: string | null;
}

let cache: BaseDespesas | null = null;

export function carregarDespesas(): BaseDespesas {
  if (cache) return cache;
  const pasta = pastaDados();
  const arquivo = path.join(pasta, "despesas.json");
  const metaArq = path.join(pasta, "despesas.meta.json");
  const dados = existsSync(arquivo)
    ? JSON.parse(readFileSync(arquivo, "utf-8"))
    : { pessoas: {}, medianas: { camara: {}, senado: {} } };
  const meta = existsSync(metaArq) ? JSON.parse(readFileSync(metaArq, "utf-8")) : {};
  cache = { ...dados, anos: meta.anos ?? [], coletadoEm: meta.coletado_em ?? null };
  return cache!;
}

export function despesasDe(casa: Casa, id: string): ResumoDespesas | null {
  return carregarDespesas().pessoas[`${casa}:${id}`] ?? null;
}

export const FONTE_COTA: Record<Casa, { nome: string; url: string }> = {
  camara: {
    nome: "Cota para o Exercício da Atividade Parlamentar (CEAP), Câmara dos Deputados",
    url: "https://www.camara.leg.br/transparencia/gastos-parlamentares",
  },
  senado: {
    nome: "Cota para o Exercício da Atividade Parlamentar dos Senadores (CEAPS), Senado Federal",
    url: "https://www12.senado.leg.br/transparencia/sen/gastos",
  },
};

/** Barras do gráfico mensal: valores em fração do maior mês do período. */
export function barrasMensais(porMes: Record<string, number>): { mes: string; valor: number; fracao: number }[] {
  const entradas = Object.entries(porMes).sort(([a], [b]) => a.localeCompare(b));
  const maior = Math.max(0, ...entradas.map(([, v]) => v));
  return entradas.map(([mes, valor]) => ({ mes, valor, fracao: maior > 0 ? Math.max(0, valor) / maior : 0 }));
}
