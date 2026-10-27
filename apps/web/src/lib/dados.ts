import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { BaseDados, Casa, MetaFonte, Parlamentar, ParlamentarBruto } from "./tipos";

const RAIZ_WEB = process.cwd();
const PADRAO_COLETA = path.resolve(RAIZ_WEB, "../../pipelines/dados/normalizado");
const EXEMPLO = path.resolve(RAIZ_WEB, "dados-exemplo");
const CASAS: Casa[] = ["camara", "senado"];

export function lerJsonl(texto: string): ParlamentarBruto[] {
  return texto
    .split("\n")
    .map((linha) => linha.trim())
    .filter(Boolean)
    .map((linha) => JSON.parse(linha) as ParlamentarBruto);
}

/** Garante slugs únicos: na colisão, o segundo ganha o sufixo da Casa e, se preciso, o id. */
export function atribuirSlugs(registros: ParlamentarBruto[]): Parlamentar[] {
  const usados = new Set<string>();
  return registros.map((r) => {
    let slug = r.slug;
    if (usados.has(slug)) slug = `${r.slug}-${r.fonte}`;
    if (usados.has(slug)) slug = `${r.slug}-${r.fonte}-${r.id_externo}`;
    usados.add(slug);
    return { ...r, slugSite: slug };
  });
}

export function carregarDe(pasta: string, exemplo: boolean): BaseDados {
  const registros: ParlamentarBruto[] = [];
  const meta: BaseDados["meta"] = {};
  for (const casa of CASAS) {
    const arquivo = path.join(pasta, `${casa}.jsonl`);
    if (!existsSync(arquivo)) continue;
    registros.push(...lerJsonl(readFileSync(arquivo, "utf-8")));
    const arquivoMeta = path.join(pasta, `${casa}.meta.json`);
    if (existsSync(arquivoMeta)) {
      meta[casa] = JSON.parse(readFileSync(arquivoMeta, "utf-8")) as MetaFonte;
    }
  }
  registros.sort((a, b) => a.nome_publico.localeCompare(b.nome_publico, "pt-BR"));
  return { parlamentares: atribuirSlugs(registros), meta, exemplo };
}

let cache: BaseDados | null = null;

/**
 * Lê a coleta real (EPB_DADOS ou pipelines/dados/normalizado). Sem ela, usa os
 * dados fictícios de dados-exemplo/, e o site mostra um aviso em todas as páginas.
 */
export function carregarBase(): BaseDados {
  if (cache) return cache;
  const pasta = process.env.EPB_DADOS ? path.resolve(process.env.EPB_DADOS) : PADRAO_COLETA;
  const temColeta = CASAS.some((c) => existsSync(path.join(pasta, `${c}.jsonl`)));
  cache = temColeta ? carregarDe(pasta, false) : carregarDe(EXEMPLO, true);
  return cache;
}

/** A pasta de onde os outros conjuntos (votações, despesas) são lidos: a mesma dos parlamentares. */
export function pastaDados(): string {
  if (carregarBase().exemplo) return EXEMPLO;
  return process.env.EPB_DADOS ? path.resolve(process.env.EPB_DADOS) : PADRAO_COLETA;
}

export function buscarPorSlug(slug: string): Parlamentar | undefined {
  return carregarBase().parlamentares.find((p) => p.slugSite === slug);
}
