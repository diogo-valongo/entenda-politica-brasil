import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { carregarBase, pastaDados } from "./dados";
import type { AutorProposicao, Casa, Parlamentar, Proposicao, Status, Votacao, Voto } from "./tipos";

export interface BaseProjetos {
  proposicoes: Proposicao[];
  votacoes: Votacao[];
  coletadoEm: string | null;
}

function lerLinhas<T>(arquivo: string): T[] {
  if (!existsSync(arquivo)) return [];
  return readFileSync(arquivo, "utf-8")
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as T);
}

let cache: BaseProjetos | null = null;

/** Usa a mesma pasta que os parlamentares: coleta real ou dados de exemplo. */
export function carregarProjetos(): BaseProjetos {
  if (cache) return cache;
  const pasta = pastaDados();
  const metaArq = path.join(pasta, "votacoes.meta.json");
  cache = {
    proposicoes: lerLinhas<Proposicao>(path.join(pasta, "proposicoes.jsonl")),
    votacoes: lerLinhas<Votacao>(path.join(pasta, "votacoes.jsonl")),
    coletadoEm: existsSync(metaArq) ? JSON.parse(readFileSync(metaArq, "utf-8")).coletado_em : null,
  };
  return cache;
}

export const slugProposicao = (chave: string) => chave.toLowerCase();

export function rotulo(p: Pick<Proposicao, "sigla" | "numero" | "ano">): string {
  return `${p.sigla} ${p.numero}/${p.ano}`;
}

const CONCLUIDA = /transformad|promulgad|sancionad|arquivad|prejudicad|retirad|vetad|rejeitad/i;

/** Traduz a situação oficial para os dois estados que o site mostra. */
export function statusDe(p: Proposicao): Status {
  return p.situacao && CONCLUIDA.test(p.situacao) ? "concluido" : "em_andamento";
}

export function votacoesDa(chave: string): Votacao[] {
  return carregarProjetos()
    .votacoes.filter((v) => v.proposicao === chave)
    .sort((a, b) => b.data.localeCompare(a.data) || b.id_externo.localeCompare(a.id_externo));
}

/** A votação de mérito mais recente em cada Casa: é dela que saem apoiadores e opositores. */
export function votacoesDecisivas(chave: string): Votacao[] {
  const porCasa = new Map<Casa, Votacao>();
  for (const v of votacoesDa(chave)) if (v.merito && !porCasa.has(v.casa)) porCasa.set(v.casa, v);
  return [...porCasa.values()];
}

export interface Placar {
  sim: number;
  nao: number;
  outros: number;
}

export function placar(v: Votacao): Placar {
  let sim = 0;
  let nao = 0;
  for (const x of v.votos) {
    if (x.voto === "Sim") sim++;
    else if (x.voto === "Não") nao++;
  }
  return { sim, nao, outros: v.votos.length - sim - nao };
}

/** Agrupa votos por partido, do partido com mais votos para o com menos. */
export function porPartido(votos: Voto[]): { partido: string; votos: Voto[] }[] {
  const grupos = new Map<string, Voto[]>();
  for (const v of votos) {
    const p = v.partido ?? "Sem partido";
    grupos.set(p, [...(grupos.get(p) ?? []), v]);
  }
  return [...grupos.entries()]
    .map(([partido, lista]) => ({
      partido,
      votos: lista.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    }))
    .sort((a, b) => b.votos.length - a.votos.length || a.partido.localeCompare(b.partido, "pt-BR"));
}

/** Liga o voto ao perfil do site, quando a pessoa está em exercício. */
export function indicePerfis(): Map<string, Parlamentar> {
  const mapa = new Map<string, Parlamentar>();
  for (const p of carregarBase().parlamentares) mapa.set(`${p.fonte}:${p.id_externo}`, p);
  return mapa;
}

export function urlOficial(p: Proposicao, casa: Casa): string | null {
  const id = p.ids_externos[casa];
  if (!id) return null;
  return casa === "camara"
    ? `https://www.camara.leg.br/proposicoesWeb/fichadetramitacao?idProposicao=${id}`
    : `https://www25.senado.leg.br/web/atividade/materias/-/materia/${id}`;
}

export function votosDaPessoa(casa: Casa, id: string, limite = 15) {
  const props = new Map(carregarProjetos().proposicoes.map((p) => [p.chave, p]));
  return carregarProjetos()
    .votacoes.filter((v) => v.casa === casa && v.merito)
    .flatMap((v) => {
      const voto = v.votos.find((x) => x.id_parlamentar === id);
      const prop = props.get(v.proposicao);
      return voto && prop ? [{ votacao: v, voto: voto.voto, proposicao: prop }] : [];
    })
    .sort((a, b) => b.votacao.data.localeCompare(a.votacao.data))
    .slice(0, limite);
}

export interface AutorSite {
  nome: string;
  /** "PT-SP" para parlamentares; o tipo da fonte para órgãos ("Órgão do Poder Executivo"). */
  detalhe: string | null;
  /** Perfil no site, quando a pessoa está em exercício. */
  href: string | null;
}

function autorSite(a: AutorProposicao, perfis: Map<string, Parlamentar>): AutorSite {
  const perfil = a.casa && a.id ? perfis.get(`${a.casa}:${a.id}`) : undefined;
  const partido = perfil?.partido ?? a.partido;
  const uf = perfil?.uf ?? a.uf;
  const pessoa = a.casa !== null || /deputad|senador/i.test(a.tipo);
  const detalhe = partido || uf ? [partido, uf].filter(Boolean).join("-") : pessoa ? null : a.tipo || null;
  return { nome: a.nome, detalhe, href: perfil ? `/pessoa/${perfil.slugSite}/` : null };
}

/** Autores principais da proposição e quantos só assinaram em apoio. */
export function autoria(
  p: Proposicao,
  perfis: Map<string, Parlamentar> = indicePerfis(),
): { principais: AutorSite[]; outros: number } {
  return {
    principais: (p.autores ?? []).map((a) => autorSite(a, perfis)),
    outros: p.outros_signatarios ?? 0,
  };
}

/** Uma linha curta para os cards: "Fulano (PT-SP)" ou "Fulano (PT-SP) e mais 2". */
export function autoriaCurta(p: Proposicao, perfis?: Map<string, Parlamentar>): string | null {
  const { principais } = autoria(p, perfis);
  if (principais.length === 0) return null;
  const [primeiro] = principais;
  const nome = primeiro.detalhe ? `${primeiro.nome} (${primeiro.detalhe})` : primeiro.nome;
  return principais.length > 1 ? `${nome} e mais ${principais.length - 1}` : nome;
}
