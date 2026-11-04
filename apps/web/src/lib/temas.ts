import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { resumoDe } from "./resumos";
import { TEMAS, type Tema } from "./temas-lista";
import type { Proposicao, ResumoProjeto } from "./tipos";

export { nomeTema, TEMAS, type Tema } from "./temas-lista";

const IDS = new Set<string>(TEMAS.map((t) => t.id));
const eTema = (t: string | undefined | null): t is Tema => !!t && IDS.has(t);

export interface CorrecaoTema {
  principal: string;
  secundarios?: string[];
  motivo?: string;
}

const ARQUIVO = path.resolve(process.cwd(), "../../content/temas/correcoes.json");

export function lerCorrecoes(arquivo = ARQUIVO): Record<string, CorrecaoTema> {
  if (!existsSync(arquivo)) return {};
  return (JSON.parse(readFileSync(arquivo, "utf-8")) as { correcoes?: Record<string, CorrecaoTema> })
    .correcoes ?? {};
}

let cache: Record<string, CorrecaoTema> | null = null;

export interface TemasProjeto {
  principal: Tema;
  /** Até dois outros assuntos, para o filtro achar o projeto também neles. */
  secundarios: Tema[];
  /** De onde veio o tema principal, para a página explicar. */
  origem: "correcao" | "resumo" | "oficial" | "nenhuma";
}

/**
 * Tema principal: correção manual, senão o escolhido pela IA no resumo, senão o
 * primeiro tema oficial. Os secundários vêm das classificações oficiais.
 */
export function temasDe(
  p: Proposicao,
  resumo: ResumoProjeto | null = resumoDe(p),
  correcoes: Record<string, CorrecaoTema> = (cache ??= lerCorrecoes()),
): TemasProjeto {
  const oficiais = (p.temas ?? []).filter(eTema);
  const correcao = correcoes[p.chave];
  let principal: Tema;
  let origem: TemasProjeto["origem"];
  if (correcao && eTema(correcao.principal)) {
    principal = correcao.principal;
    origem = "correcao";
  } else if (eTema(resumo?.tema_principal)) {
    principal = resumo.tema_principal;
    origem = "resumo";
  } else if (oficiais.length > 0) {
    principal = oficiais[0];
    origem = "oficial";
  } else {
    return { principal: "outros", secundarios: [], origem: "nenhuma" };
  }
  const candidatos = correcao?.secundarios ? correcao.secundarios.filter(eTema) : oficiais;
  const secundarios = [...new Set(candidatos)].filter((t) => t !== principal && t !== "outros").slice(0, 2);
  return { principal, secundarios, origem };
}
