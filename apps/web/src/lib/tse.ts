import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { pastaDados } from "./dados";
import type { BensTse, Casa, ResumoTse } from "./tipos";

interface BaseTse {
  pessoas: Record<string, ResumoTse>;
  coletadoEm: string | null;
  sancoesColetadas: boolean;
}

let cache: BaseTse | null = null;

export function carregarTse(): BaseTse {
  if (cache) return cache;
  const pasta = pastaDados();
  const arquivo = path.join(pasta, "tse.json");
  const metaArq = path.join(pasta, "tse.meta.json");
  const dados = existsSync(arquivo) ? JSON.parse(readFileSync(arquivo, "utf-8")) : { pessoas: {} };
  const meta = existsSync(metaArq) ? JSON.parse(readFileSync(metaArq, "utf-8")) : {};
  cache = {
    pessoas: dados.pessoas ?? {},
    coletadoEm: meta.coletado_em ?? null,
    sancoesColetadas: meta.sancoes_coletadas ?? false,
  };
  return cache;
}

export function tseDe(casa: Casa, id: string): ResumoTse | null {
  return carregarTse().pessoas[`${casa}:${id}`] ?? null;
}

/** Anos desde a primeira candidatura registrada (1994 em diante), contados até `hoje`. */
export function anosNaPolitica(r: ResumoTse, hoje = new Date()): number {
  return hoje.getUTCFullYear() - r.primeira_candidatura;
}

/** Variação do patrimônio declarado entre a primeira e a última eleição com bens. */
export function evolucaoBens(b: BensTse): { de: number; ate: number; inicial: number; final: number } | null {
  const anos = Object.keys(b.por_ano).map(Number).sort((x, y) => x - y);
  if (anos.length < 2) return null;
  const de = anos[0];
  const ate = anos[anos.length - 1];
  return { de, ate, inicial: b.por_ano[String(de)], final: b.por_ano[String(ate)] };
}

/** "Eleito por QP" e "Eleito por média" contam como eleito; o detalhe fica entre parênteses. */
export function rotuloResultado(resultado: string | null, eleito: boolean): string {
  if (!resultado) return "Sem resultado";
  if (!eleito || /^eleito$/i.test(resultado)) return resultado;
  const detalhe = resultado
    .replace(/^Eleito\s*/i, "")
    .replace(/^por qp$/i, "pelo quociente partidário")
    .replace(/^por média$/i, "pela média");
  return `Eleito (${detalhe})`;
}

/** Sem data final (ou com data no futuro), a sanção ainda vale. Datas no formato DD/MM/AAAA. */
export function sancaoVigente(s: { fim: string | null }, hoje = new Date()): boolean {
  if (!s.fim) return true;
  const [d, m, a] = s.fim.split("/").map(Number);
  if (!a) return true;
  return new Date(Date.UTC(a, m - 1, d)) >= hoje;
}

export const FONTES_TSE = {
  candidaturas: {
    nome: "Candidaturas e bens declarados, Portal de Dados Abertos do TSE",
    url: "https://dadosabertos.tse.jus.br/dataset/?groups=candidatos",
  },
  sancoes: {
    nome: "CEIS e CNEP, Portal da Transparência (CGU)",
    url: "https://portaldatransparencia.gov.br/sancoes",
  },
};
