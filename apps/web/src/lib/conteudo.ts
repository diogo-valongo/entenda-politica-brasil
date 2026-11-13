import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { marked } from "marked";

import { classeDoTermo, marcarEntidades, type ClasseEntidade } from "@/lib/entidades";

const PASTA = path.resolve(process.cwd(), "../../content/aprenda");

/** Componentes interativos que o Markdown pode chamar com `<!-- componente:nome -->`. */
export const COMPONENTES = [
  "fluxo-tramitacao",
  "freios-contrapesos",
  "modelo-mensagem",
  "canais-contato",
  "calendario-politico",
  "pauta-plenario",
  "motivos-transparencia",
  "quem-resolve",
] as const;

/** Componentes das páginas de estado (content/estados). */
export const COMPONENTES_ESTADO = [
  "resumo-estado",
  "como-funciona-estado",
  "governo-estado",
  "alerj",
  "eleicao-estado",
  "bancada-federal",
  "prefeituras",
  "canais-estado",
] as const;

/**
 * Grupos do índice de Como funciona, na ordem em que aparecem. Cada esfera aponta para a
 * parte de Quem está no poder que mostra quem ocupa aqueles cargos, quando ela existe.
 */
export const GRUPOS_APRENDA = [
  { id: "fundamentos", titulo: "O básico: os poderes e as leis", mapa: "/mapa/" },
  { id: "estadual", titulo: "No seu estado", mapa: "/mapa/estados/" },
  { id: "municipal", titulo: "Na sua cidade", mapa: null },
  { id: "acompanhar", titulo: "Para acompanhar e agir", mapa: null },
] as const;

export type EsferaAprenda = (typeof GRUPOS_APRENDA)[number]["id"];

/** Um pedaço do corpo: HTML vindo do Markdown ou um componente interativo marcado no texto. */
export type Parte = { html: string } | { componente: string };

export interface Secao {
  id: string;
  /** HTML do título, sem o número inicial. */
  titulo: string;
  /** Número do título "1. Sigilo..." quando o texto é uma lista numerada de seções. */
  numero?: string;
  /** Classe de cor quando o título é uma entidade, como "Legislativo". */
  classe?: ClasseEntidade;
  partes: Parte[];
}

export interface Pagina {
  slug: string;
  titulo: string;
  resumo: string;
  ordem: number;
  status: string;
  revisadoEm?: string;
  /** Cor do cartão no índice: uma classe de entidade ou "poderes" (as três). */
  cor: string;
  /** Página em destaque no índice, num cartão maior. */
  destaque: boolean;
  /** Grupo do índice: a esfera de governo de que a página trata, ou um tema transversal. */
  esfera: EsferaAprenda;
  /**
   * Posição na trilha numerada (1, 2, 3...). A página em destaque fica fora da
   * trilha, porque é a porta de entrada, e não tem número.
   */
  numero: number | null;
  minutos: number;
  html: string;
  introducao: Parte[];
  secoes: Secao[];
  classes: ClasseEntidade[];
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

const semTags = (html: string) => html.replace(/<[^>]*>/g, "");

export function ancora(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Separa o HTML nos marcadores `<!-- componente:nome -->`. */
export function separarPartes(html: string): Parte[] {
  const pedacos = html.split(/<!--\s*componente:([a-z0-9-]+)\s*-->/);
  return pedacos
    .map((p, i): Parte => (i % 2 ? { componente: p } : { html: p }))
    .filter((p) => !("html" in p) || p.html.trim() !== "");
}

/**
 * Parágrafos que começam com "Como o site lida:", "O que você pode fazer:" ou "Veja também no
 * Politicômetro:" viram notas destacadas, cada uma com a sua cor.
 */
export function destacarNotas(html: string): string {
  return html
    .replace(/<p><strong>(Como o site lida:)<\/strong>/g, '<p class="nota-site"><strong>$1</strong>')
    .replace(/<p><strong>(O que você pode fazer:)<\/strong>/g, '<p class="nota-cidadao"><strong>$1</strong>')
    .replace(/<p><strong>(Veja também no Politicômetro:)<\/strong>/g, '<p class="nota-externa"><strong>$1</strong>');
}

/** Divide o HTML nos títulos de nível 2, que viram seções com âncora. */
export function separarSecoes(html: string): { introducao: Parte[]; secoes: Secao[] } {
  const pedacos = html.split(/<h2>([\s\S]*?)<\/h2>/);
  const secoes: Secao[] = [];
  for (let i = 1; i < pedacos.length; i += 2) {
    const numerado = pedacos[i].match(/^(\d+)\.\s+([\s\S]*)$/);
    const titulo = numerado ? numerado[2] : pedacos[i];
    secoes.push({
      id: ancora(semTags(titulo)),
      titulo,
      numero: numerado?.[1],
      classe: classeDoTermo(semTags(titulo)),
      partes: separarPartes(pedacos[i + 1]),
    });
  }
  return { introducao: separarPartes(pedacos[0]), secoes };
}

/** Markdown versionado em content/ para HTML, com notas destacadas e entidades coloridas. */
export function renderizar(markdown: string): { html: string; classes: ClasseEntidade[] } {
  return marcarEntidades(destacarNotas(marked.parse(markdown, { async: false })));
}

export function listarPaginas(): Pagina[] {
  const paginas = readdirSync(PASTA)
    .filter((f) => f.endsWith(".md"))
    .map((arquivo) => {
      const { dados, corpo } = separarFrontmatter(readFileSync(path.join(PASTA, arquivo), "utf-8"));
      // O título já aparece no cabeçalho da página, então o H1 do Markdown sai do corpo.
      const semH1 = corpo.replace(/^\s*# .*\n/, "");
      const { html, classes } = renderizar(semH1);
      return {
        slug: arquivo.replace(/\.md$/, ""),
        titulo: dados.titulo ?? arquivo,
        resumo: dados.resumo ?? "",
        ordem: Number(dados.ordem ?? 99),
        status: dados.status ?? "publicado",
        revisadoEm: dados.revisado_em,
        cor: dados.cor ?? "legislativo",
        destaque: dados.destaque === "sim",
        esfera: (GRUPOS_APRENDA.some((g) => g.id === dados.esfera) ? dados.esfera : "acompanhar") as EsferaAprenda,
        minutos: Math.max(1, Math.round(semH1.split(/\s+/).length / 200)),
        html,
        ...separarSecoes(html),
        classes,
      };
    })
    .sort((a, b) => a.ordem - b.ordem);
  let n = 0;
  return paginas.map((p) => ({ ...p, numero: p.destaque ? null : ++n }));
}

/** Número com dois dígitos, como aparece nos cartões e no topo da página. */
export function formatarNumero(numero: number): string {
  return String(numero).padStart(2, "0");
}

export function buscarPagina(slug: string): Pagina | undefined {
  return listarPaginas().find((p) => p.slug === slug);
}
