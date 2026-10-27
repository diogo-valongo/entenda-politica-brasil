import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { pastaDados } from "./dados";
import type { OrgaoExecutivo } from "./tipos";

export interface BaseExecutivo {
  presidencia: OrgaoExecutivo | null;
  orgaosPresidencia: OrgaoExecutivo[];
  ministerios: OrgaoExecutivo[];
  coletadoEm: string | null;
}

export function agruparExecutivo(orgaos: OrgaoExecutivo[]): Omit<BaseExecutivo, "coletadoEm"> {
  const porNome = (a: OrgaoExecutivo, b: OrgaoExecutivo) => a.nome.localeCompare(b.nome, "pt-BR");
  return {
    presidencia: orgaos.find((o) => o.tipo === "presidencia") ?? null,
    orgaosPresidencia: orgaos.filter((o) => o.tipo === "orgao_presidencia").sort(porNome),
    ministerios: orgaos.filter((o) => o.tipo === "ministerio").sort(porNome),
  };
}

let cache: BaseExecutivo | null = null;

export function carregarExecutivo(): BaseExecutivo {
  if (cache) return cache;
  const pasta = pastaDados();
  const arquivo = path.join(pasta, "executivo.jsonl");
  const metaArq = path.join(pasta, "executivo.meta.json");
  const orgaos: OrgaoExecutivo[] = existsSync(arquivo)
    ? readFileSync(arquivo, "utf-8")
        .split("\n")
        .filter((l) => l.trim())
        .map((l) => JSON.parse(l))
    : [];
  const meta = existsSync(metaArq) ? JSON.parse(readFileSync(metaArq, "utf-8")) : {};
  cache = { ...agruparExecutivo(orgaos), coletadoEm: meta.coletado_em ?? null };
  return cache;
}

/** Nome curto para o cartão: "Ministério da Saúde" vira "Saúde". */
export function nomeCurto(nome: string): string {
  return nome.replace(/^Ministério (?:da |do |das |dos |de )?/, "").replace(/ da Presidência da República$/, "");
}
