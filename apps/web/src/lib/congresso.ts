/**
 * Organiza o Congresso em Casa > partido > parlamentar para o mapa do poder.
 * Funções puras, usadas pelo componente do mapa e testadas em tests/congresso.test.ts.
 */
import type { Casa, Parlamentar } from "./tipos";

export const NOME_CASA: Record<Casa, string> = {
  camara: "Câmara dos Deputados",
  senado: "Senado Federal",
};

export const SEM_PARTIDO = "Sem partido";

/** Nome de cada unidade da federação, para agrupar e filtrar por estado. */
export const NOME_UF: Record<string, string> = {
  AC: "Acre", AL: "Alagoas", AM: "Amazonas", AP: "Amapá", BA: "Bahia", CE: "Ceará",
  DF: "Distrito Federal", ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão", MG: "Minas Gerais",
  MS: "Mato Grosso do Sul", MT: "Mato Grosso", PA: "Pará", PB: "Paraíba", PE: "Pernambuco",
  PI: "Piauí", PR: "Paraná", RJ: "Rio de Janeiro", RN: "Rio Grande do Norte", RO: "Rondônia",
  RR: "Roraima", RS: "Rio Grande do Sul", SC: "Santa Catarina", SE: "Sergipe", SP: "São Paulo",
  TO: "Tocantins",
};

export function nomeUf(uf: string): string {
  return NOME_UF[uf] ?? uf;
}

/** Estados que pedem artigo: "do Rio de Janeiro", "da Bahia"; os outros vão sem: "de São Paulo". */
const ARTIGO_UF: Record<string, "o" | "a"> = {
  AC: "o", AM: "o", AP: "o", CE: "o", DF: "o", ES: "o", MA: "o", PA: "o", PI: "o", PR: "o",
  RJ: "o", RN: "o", RS: "o", TO: "o", BA: "a", PB: "a",
};

/** "de", "em" com o artigo certo antes do nome do estado: deUf("RJ") = "do Rio de Janeiro". */
export function deUf(uf: string): string {
  const artigo = ARTIGO_UF[uf];
  return `${artigo ? `d${artigo}` : "de"} ${nomeUf(uf)}`;
}

export function emUf(uf: string): string {
  const artigo = ARTIGO_UF[uf];
  return `${artigo ? `n${artigo}` : "em"} ${nomeUf(uf)}`;
}

/** Como a lista de parlamentares é dividida em grupos que abrem e fecham. */
export type Agrupamento = "partido" | "uf";

export interface Filtros {
  partidos: string[]; // vazio = todos
  uf: string | null;
  casas: Casa[]; // vazio = todas
  busca: string;
}

export const FILTROS_VAZIOS: Filtros = { partidos: [], uf: null, casas: [], busca: "" };

/** Até este número de pessoas visíveis, todos os partidos aparecem já abertos. */
export const LIMITE_AUTO_EXPANDIR = 40;

export function partidoDe(p: Parlamentar): string {
  return p.partido ?? SEM_PARTIDO;
}

function semAcento(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function filtrar(lista: Parlamentar[], f: Filtros): Parlamentar[] {
  const busca = semAcento(f.busca.trim());
  return lista.filter(
    (p) =>
      (f.partidos.length === 0 || f.partidos.includes(partidoDe(p))) &&
      (f.uf === null || p.uf === f.uf) &&
      (f.casas.length === 0 || f.casas.includes(p.fonte)) &&
      (busca === "" ||
        semAcento(p.nome_publico).includes(busca) ||
        semAcento(p.nome_civil ?? "").includes(busca)),
  );
}

/** Partidos com quantos parlamentares cada um tem, do maior para o menor. */
export function contarPartidos(lista: Parlamentar[]): { sigla: string; total: number }[] {
  const contagem = new Map<string, number>();
  for (const p of lista) contagem.set(partidoDe(p), (contagem.get(partidoDe(p)) ?? 0) + 1);
  return [...contagem.entries()]
    .map(([sigla, total]) => ({ sigla, total }))
    .sort((a, b) => b.total - a.total || a.sigla.localeCompare(b.sigla, "pt-BR"));
}

/**
 * Liga ou desliga uma Casa no filtro, onde lista vazia significa "todas".
 * Desmarcar uma Casa quando todas estão visíveis deixa só a outra; marcar as
 * duas, ou desmarcar a última, volta para "todas".
 */
export function alternarItem(casas: Casa[], casa: Casa): Casa[] {
  const todas: Casa[] = ["camara", "senado"];
  const atuais = casas.length === 0 ? todas : casas;
  const novas = atuais.includes(casa) ? atuais.filter((c) => c !== casa) : [...atuais, casa];
  return novas.length === 0 || novas.length === todas.length ? [] : novas;
}

export function idPartido(casa: Casa, sigla: string): string {
  return `partido:${casa}:${sigla}`;
}

export interface GrupoPartido {
  id: string;
  sigla: string;
  total: number;
  pessoas: Parlamentar[];
}

export interface GrupoCasa {
  casa: Casa;
  nome: string;
  total: number;
  partidos: GrupoPartido[];
}

/** Separa as pessoas visíveis por Casa e, dentro dela, por partido, do maior para o menor. */
export function agruparPorCasa(visiveis: Parlamentar[]): GrupoCasa[] {
  const grupos: GrupoCasa[] = [];
  for (const casa of ["camara", "senado"] as Casa[]) {
    const daCasa = visiveis.filter((p) => p.fonte === casa);
    if (daCasa.length === 0) continue;
    grupos.push({
      casa,
      nome: NOME_CASA[casa],
      total: daCasa.length,
      partidos: contarPartidos(daCasa).map(({ sigla, total }) => ({
        id: idPartido(casa, sigla),
        sigla,
        total,
        pessoas: daCasa.filter((p) => partidoDe(p) === sigla),
      })),
    });
  }
  return grupos;
}

/**
 * Um partido aparece aberto quando a pessoa clicou nele ou quando os filtros já
 * deixaram pouca gente na tela, para a busca por nome mostrar o resultado direto.
 */
export function estaAberto(
  id: string,
  totalVisivel: number,
  abertos: ReadonlySet<string>,
  limite = LIMITE_AUTO_EXPANDIR,
): boolean {
  return totalVisivel <= limite || abertos.has(id);
}

export interface Grupo {
  id: string;
  /** Sigla do partido ou do estado. */
  rotulo: string;
  /** Nome por extenso, quando houver (o do estado). */
  nome: string | null;
  total: number;
  pessoas: Parlamentar[];
}

/**
 * Divide uma Casa em grupos: por partido, do maior para o menor, ou por estado,
 * em ordem alfabética do nome do estado (é assim que se procura o próprio estado).
 */
export function agrupar(casa: Casa, lista: Parlamentar[], por: Agrupamento): Grupo[] {
  if (por === "partido") {
    return contarPartidos(lista).map(({ sigla, total }) => ({
      id: idPartido(casa, sigla),
      rotulo: sigla,
      nome: null,
      total,
      pessoas: lista.filter((p) => partidoDe(p) === sigla),
    }));
  }
  const ufs = [...new Set(lista.map((p) => p.uf))].sort((a, b) => nomeUf(a).localeCompare(nomeUf(b), "pt-BR"));
  return ufs.map((uf) => {
    const pessoas = lista.filter((p) => p.uf === uf);
    return { id: `uf:${casa}:${uf}`, rotulo: uf, nome: nomeUf(uf), total: pessoas.length, pessoas };
  });
}
