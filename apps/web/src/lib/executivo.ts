import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { pastaDados } from "./dados";
import type { OrgaoExecutivo } from "./tipos";

/** Presidente, vice e o que mais é conferido à mão (content/executivo/governo.json). */
export interface PessoaChefia {
  nome: string;
  cargo: string;
  partido?: string;
  desde?: string;
  url: string;
}

export interface Chefia {
  conferido_em: string;
  nota: string;
  presidente: PessoaChefia;
  vice: PessoaChefia;
  eleicao?: { texto: string; url: string };
  ministros?: { url: string; atualizado_na_fonte?: string };
}

export interface AreaGoverno {
  id: string;
  nome: string;
  descricao: string;
  ministerios: OrgaoExecutivo[];
}

export interface BaseExecutivo {
  presidencia: OrgaoExecutivo | null;
  orgaosPresidencia: OrgaoExecutivo[];
  ministerios: OrgaoExecutivo[];
  coletadoEm: string | null;
  chefia: Chefia | null;
}

/** Áreas de governo, para o leitor achar o ministério pelo assunto. A ordem é a da página. */
export const AREAS: { id: string; nome: string; descricao: string; palavras: RegExp }[] = [
  {
    id: "economia",
    nome: "Economia e contas públicas",
    descricao: "Impostos, orçamento, dívida, indústria, comércio e o funcionamento da máquina pública.",
    palavras: /fazenda|planejamento|gest[aã]o e da inova|ind[uú]stria|empreendedorismo/i,
  },
  {
    id: "social",
    nome: "Saúde, educação e proteção social",
    descricao: "SUS, escolas e universidades, Bolsa Família, aposentadorias e emprego.",
    palavras: /sa[uú]de|educa[cç][aã]o|assist[eê]ncia social|previd[eê]ncia|trabalho/i,
  },
  {
    id: "direitos",
    nome: "Direitos e cidadania",
    descricao: "Políticas para grupos que historicamente tiveram menos acesso a direitos.",
    palavras: /direitos humanos|mulheres|igualdade racial|povos ind[ií]genas/i,
  },
  {
    id: "infraestrutura",
    nome: "Infraestrutura e cidades",
    descricao: "Estradas, portos, aeroportos, energia, telecomunicações, moradia e saneamento.",
    palavras: /transportes|portos|minas e energia|comunica[cç][oõ]es|cidades|integra[cç][aã]o/i,
  },
  {
    id: "campo",
    nome: "Campo e meio ambiente",
    descricao: "Agronegócio, agricultura familiar, pesca, florestas e clima.",
    palavras: /agricultura|agr[aá]rio|pesca|meio ambiente/i,
  },
  {
    id: "estado",
    nome: "Segurança, defesa e relações exteriores",
    descricao: "Polícia Federal, Forças Armadas e a diplomacia do Brasil com outros países.",
    palavras: /justi[cç]a|defesa|rela[cç][oõ]es exteriores/i,
  },
  {
    id: "conhecimento",
    nome: "Ciência, cultura, esporte e turismo",
    descricao: "Pesquisa, inovação, incentivo à cultura e ao esporte, e promoção do turismo.",
    palavras: /ci[eê]ncia|cultura|esporte|turismo/i,
  },
];

export function areaDe(nome: string): string {
  return AREAS.find((a) => a.palavras.test(nome))?.id ?? "outras";
}

/** Ministérios agrupados por área; os que não se encaixam vão para "Outras áreas". */
export function agruparPorArea(ministerios: OrgaoExecutivo[]): AreaGoverno[] {
  const areas: AreaGoverno[] = [
    ...AREAS.map(({ id, nome, descricao }) => ({ id, nome, descricao, ministerios: [] as OrgaoExecutivo[] })),
    { id: "outras", nome: "Outras áreas", descricao: "", ministerios: [] },
  ];
  for (const m of ministerios) areas.find((a) => a.id === areaDe(m.nome))!.ministerios.push(m);
  return areas.filter((a) => a.ministerios.length > 0);
}

export function agruparExecutivo(
  orgaos: OrgaoExecutivo[],
): Omit<BaseExecutivo, "coletadoEm" | "chefia"> {
  const porNome = (a: OrgaoExecutivo, b: OrgaoExecutivo) => a.nome.localeCompare(b.nome, "pt-BR");
  return {
    presidencia: orgaos.find((o) => o.tipo === "presidencia") ?? null,
    orgaosPresidencia: orgaos.filter((o) => o.tipo === "orgao_presidencia").sort(porNome),
    ministerios: orgaos.filter((o) => o.tipo === "ministerio").sort(porNome),
  };
}

/** A Vice-Presidência é chefiada pelo vice, que não aparece na lista de ministros. */
export function completarComChefia(orgaos: OrgaoExecutivo[], chefia: Chefia | null): OrgaoExecutivo[] {
  if (!chefia) return orgaos;
  return orgaos.map((o) =>
    !o.titular && /^Vice-Presid[eê]ncia/i.test(o.nome)
      ? { ...o, titular: { nome: chefia.vice.nome, cargo: chefia.vice.cargo, url: chefia.vice.url, fonte: "conferido", data: chefia.conferido_em } }
      : o,
  );
}

/** Órgãos de assessoria direta, que não têm ministro à frente. */
export function semMinistro(o: OrgaoExecutivo): boolean {
  return /^(Gabinete Pessoal|Assessoria Especial)/i.test(o.nome);
}

const ARQ_CHEFIA = path.resolve(process.cwd(), "../../content/executivo/governo.json");

export function carregarChefia(arquivo = ARQ_CHEFIA): Chefia | null {
  return existsSync(arquivo) ? (JSON.parse(readFileSync(arquivo, "utf-8")) as Chefia) : null;
}

let cache: BaseExecutivo | null = null;

export function carregarExecutivo(): BaseExecutivo {
  if (cache) return cache;
  const pasta = pastaDados();
  const arquivo = path.join(pasta, "executivo.jsonl");
  const metaArq = path.join(pasta, "executivo.meta.json");
  const chefia = carregarChefia();
  const orgaos: OrgaoExecutivo[] = existsSync(arquivo)
    ? readFileSync(arquivo, "utf-8")
        .split("\n")
        .filter((l) => l.trim())
        .map((l) => JSON.parse(l))
    : [];
  const meta = existsSync(metaArq) ? JSON.parse(readFileSync(metaArq, "utf-8")) : {};
  cache = {
    ...agruparExecutivo(completarComChefia(orgaos, chefia)),
    coletadoEm: meta.coletado_em ?? null,
    chefia,
  };
  return cache;
}

/** Nome curto para o cartão: "Ministério da Saúde" vira "Saúde". */
export function nomeCurto(nome: string): string {
  return nome.replace(/^Ministério (?:da |do |das |dos |de )?/, "").replace(/ da Presidência da República$/, "");
}
