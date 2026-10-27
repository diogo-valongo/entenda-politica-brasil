import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { marked } from "marked";

const PASTA = path.resolve(process.cwd(), "../../content/aprenda");

export interface Pagina {
  slug: string;
  titulo: string;
  resumo: string;
  ordem: number;
  status: string;
  html: string;
}

/** Lê o bloco `---` do início do Markdown (só pares chave: valor, sem aninhamento). */
export function separarFrontmatter(texto: string): { dados: Record<string, string>; corpo: string } {
  const m = texto.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) return { dados: {}, corpo: texto };
  const dados: Record<string, string> = {};
  for (const linha of m[1].split("\n")) {
    const i = linha.indexOf(":");
    if (i > 0) dados[linha.slice(0, i).trim()] = linha.slice(i + 1).trim();
  }
  return { dados, corpo: texto.slice(m[0].length) };
}

export function listarPaginas(): Pagina[] {
  return readdirSync(PASTA)
    .filter((f) => f.endsWith(".md"))
    .map((arquivo) => {
      const { dados, corpo } = separarFrontmatter(readFileSync(path.join(PASTA, arquivo), "utf-8"));
      // O título já aparece no cabeçalho da página, então o H1 do Markdown sai do corpo.
      const semH1 = corpo.replace(/^\s*# .*\n/, "");
      return {
        slug: arquivo.replace(/\.md$/, ""),
        titulo: dados.titulo ?? arquivo,
        resumo: dados.resumo ?? "",
        ordem: Number(dados.ordem ?? 99),
        status: dados.status ?? "publicado",
        html: marked.parse(semH1, { async: false }),
      };
    })
    .sort((a, b) => a.ordem - b.ordem);
}

export function buscarPagina(slug: string): Pagina | undefined {
  return listarPaginas().find((p) => p.slug === slug);
}
