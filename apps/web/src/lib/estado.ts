/**
 * Páginas dos estados: o texto curado de content/estados/<uf>.md, os canais de
 * content/estados/<uf>.canais.json e a coleta estado-<uf>.json (ver epb.estado_rj).
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { renderizar, separarFrontmatter, separarSecoes, type Parte, type Secao } from "./conteudo";
import { pastaDados } from "./dados";
import type { ClasseEntidade } from "./entidades";

const PASTA = path.resolve(process.cwd(), "../../content/estados");

export interface TextoEstado {
  uf: string;
  slug: string;
  nome: string;
  resumo: string;
  status: string;
  revisadoEm?: string;
  introducao: Parte[];
  secoes: Secao[];
  classes: ClasseEntidade[];
}

/** Estados planejados que ainda não têm página, para o índice. */
export const PROXIMOS_ESTADOS = [
  { uf: "MG", nome: "Minas Gerais" },
  { uf: "SP", nome: "São Paulo" },
  { uf: "PE", nome: "Pernambuco" },
];

export function listarEstados(): TextoEstado[] {
  if (!existsSync(PASTA)) return [];
  return readdirSync(PASTA)
    .filter((f) => f.endsWith(".md"))
    .map((arquivo) => {
      const { dados, corpo } = separarFrontmatter(readFileSync(path.join(PASTA, arquivo), "utf-8"));
      const { html, classes } = renderizar(corpo.replace(/^\s*# .*\n/, ""));
      const uf = (dados.uf ?? arquivo.replace(/\.md$/, "")).toUpperCase();
      return {
        uf,
        slug: uf.toLowerCase(),
        nome: dados.nome ?? uf,
        resumo: dados.resumo ?? "",
        status: dados.status ?? "publicado",
        revisadoEm: dados.revisado_em,
        ...separarSecoes(html),
        classes,
      };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

export function buscarEstado(slug: string): TextoEstado | undefined {
  return listarEstados().find((e) => e.slug === slug.toLowerCase());
}

// --- Canais de contato, curados à mão ---------------------------------------------------

export type TipoCanal = "informacao" | "ouvidoria" | "denuncia" | "acompanhar" | "contato";

export interface Canal {
  tipo: TipoCanal;
  nome: string;
  url: string;
  descricao?: string;
}

export interface OrgaoCanais {
  orgao: string;
  classe: ClasseEntidade;
  descricao: string;
  canais: Canal[];
}

export const NOME_TIPO_CANAL: Record<TipoCanal, string> = {
  informacao: "Pedir informação",
  ouvidoria: "Reclamar ou sugerir",
  denuncia: "Denunciar",
  acompanhar: "Acompanhar",
  contato: "Falar com",
};

export function carregarCanais(uf: string): OrgaoCanais[] {
  const arquivo = path.join(PASTA, `${uf.toLowerCase()}.canais.json`);
  if (!existsSync(arquivo)) return [];
  return JSON.parse(readFileSync(arquivo, "utf-8")) as OrgaoCanais[];
}

// --- Coleta ----------------------------------------------------------------------------

export interface PessoaCargo {
  nome: string;
  cargo: string;
  partido?: string | null;
  url?: string | null;
  foto?: string | null;
}

export interface Secretaria {
  nome: string;
  url?: string | null;
  titular?: { nome: string; cargo?: string | null } | null;
}

export interface DeputadoEstadual {
  id: string;
  nome: string;
  partido: string | null;
  url: string | null;
  foto: string | null;
  email?: string | null;
  telefone?: string | null;
  /** Data da posse na legislatura atual (dd/mm/aaaa), como no perfil da Alerj. */
  posse?: string | null;
}

/** Uma candidatura do TSE com resultado, já em caixa de frase. */
export interface CandidaturaEstado {
  cargo: string;
  turno: number;
  nome_urna: string;
  partido: string | null;
  numero: string | null;
  resultado: string | null;
  eleito: boolean;
}

export interface EleicaoEstado {
  ano: number;
  url: string;
  candidaturas: CandidaturaEstado[];
}

export interface DadosEstado {
  uf: string;
  coletado_em: string | null;
  governo: {
    url: string;
    chefe: PessoaCargo | null;
    secretarias: Secretaria[];
    erro?: string | null;
    /** Preenchidos quando o chefe do governo veio do arquivo curado. */
    conferidoEm?: string;
    nota?: string;
  } | null;
  assembleia: {
    url: string;
    url_mesa?: string;
    deputados: DeputadoEstadual[];
    mesa: (PessoaCargo & { id?: string })[];
    /** Manchetes da página inicial da Alerj; `pauta` marca as da pauta do Plenário. */
    noticias?: { data: string | null; titulo: string; resumo: string | null; url: string; pauta: boolean }[];
    erro?: string | null;
  } | null;
  eleicoes: EleicaoEstado[];
}

/** O que é conferido à mão (content/estados/<uf>.curado.json) quando não há fonte legível. */
export interface Curado {
  governo?: { conferido_em: string; nota: string; chefe: PessoaCargo };
}

export function carregarCurado(uf: string): Curado {
  const arquivo = path.join(PASTA, `${uf.toLowerCase()}.curado.json`);
  return existsSync(arquivo) ? (JSON.parse(readFileSync(arquivo, "utf-8")) as Curado) : {};
}

/**
 * A coleta do estado, com o chefe do governo conferido à mão quando a coleta não o trouxe.
 * Sem coleta nenhuma, devolve só o que é curado, e cada bloco diz o que faltou.
 */
export function carregarDadosEstado(uf: string): DadosEstado | null {
  const arquivo = path.join(pastaDados(), `estado-${uf.toLowerCase()}.json`);
  const coletado = existsSync(arquivo) ? (JSON.parse(readFileSync(arquivo, "utf-8")) as DadosEstado) : null;
  const curado = carregarCurado(uf).governo;
  if (!coletado && !curado) return null;
  const dados: DadosEstado = coletado ?? { uf: uf.toUpperCase(), coletado_em: null, governo: null, assembleia: null, eleicoes: [] };
  if (curado && !dados.governo?.chefe) {
    dados.governo = {
      url: dados.governo?.url ?? "https://www.rj.gov.br/",
      chefe: curado.chefe,
      secretarias: dados.governo?.secretarias ?? [],
      conferidoEm: curado.conferido_em,
      nota: curado.nota,
    };
  }
  return dados;
}

/** Eleitos de um cargo numa eleição, do mais votado (ordem do arquivo) para o menos. */
export function eleitosDe(eleicao: EleicaoEstado | undefined, cargo: string): CandidaturaEstado[] {
  if (!eleicao) return [];
  const alvo = cargo.toLowerCase();
  return eleicao.candidaturas.filter((c) => c.eleito && c.cargo.toLowerCase() === alvo);
}
