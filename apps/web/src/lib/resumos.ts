import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { carregarBase } from "./dados";
import type { Proposicao, ResumoProjeto } from "./tipos";

const ARQUIVO = path.resolve(process.cwd(), "../../content/resumos/projetos.json");
const EXEMPLO = path.resolve(process.cwd(), "dados-exemplo/resumos.json");

export function lerResumos(arquivo: string): Record<string, ResumoProjeto> {
  if (!existsSync(arquivo)) return {};
  return (JSON.parse(readFileSync(arquivo, "utf-8")) as { resumos?: Record<string, ResumoProjeto> })
    .resumos ?? {};
}

let cache: Record<string, ResumoProjeto> | null = null;

/** Os resumos ficam no repositório (content/resumos); com dados fictícios, usa os de exemplo. */
function todos(): Record<string, ResumoProjeto> {
  cache ??= lerResumos(carregarBase().exemplo ? EXEMPLO : ARQUIVO);
  return cache;
}

/** Só devolve o resumo se ele foi feito a partir da ementa oficial atual. */
export function resumoDe(p: Proposicao, resumos = todos()): ResumoProjeto | null {
  const r = resumos[p.chave];
  return r && r.ementa.trim() === p.ementa.trim() ? r : null;
}
