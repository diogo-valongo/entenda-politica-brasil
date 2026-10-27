/**
 * Monta o grafo hierárquico do Congresso: Congresso > Casa > partido > parlamentar.
 * Funções puras, usadas pelo componente do mapa e testadas em tests/grafo.test.ts.
 */
import type { Casa, Parlamentar } from "./tipos";

export const NOME_CASA: Record<Casa, string> = {
  camara: "Câmara dos Deputados",
  senado: "Senado Federal",
};

export const SEM_PARTIDO = "Sem partido";

export interface Filtros {
  partidos: string[]; // vazio = todos
  uf: string | null;
  casas: Casa[]; // vazio = todas
  busca: string;
}

export const FILTROS_VAZIOS: Filtros = { partidos: [], uf: null, casas: [], busca: "" };

export type TipoNo = "raiz" | "casa" | "partido" | "pessoa";

export interface No {
  id: string;
  rotulo: string;
  tipo: TipoNo;
  pai: string | null;
  total?: number;
  slug?: string;
  expandido?: boolean;
}

export interface Aresta {
  id: string;
  origem: string;
  destino: string;
}

/** Abaixo deste número de pessoas visíveis, todos os partidos aparecem já abertos. */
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

export function montarGrafo(
  visiveis: Parlamentar[],
  abertos: ReadonlySet<string>,
): { nos: No[]; arestas: Aresta[] } {
  const nos: No[] = [
    { id: "raiz", rotulo: "Congresso Nacional", tipo: "raiz", pai: null, total: visiveis.length },
  ];
  const arestas: Aresta[] = [];
  const autoExpandir = visiveis.length <= LIMITE_AUTO_EXPANDIR;

  for (const casa of ["camara", "senado"] as Casa[]) {
    const daCasa = visiveis.filter((p) => p.fonte === casa);
    if (daCasa.length === 0) continue;
    const idCasa = `casa:${casa}`;
    nos.push({ id: idCasa, rotulo: NOME_CASA[casa], tipo: "casa", pai: "raiz", total: daCasa.length });
    arestas.push({ id: `raiz->${idCasa}`, origem: "raiz", destino: idCasa });

    for (const { sigla, total } of contarPartidos(daCasa)) {
      const id = idPartido(casa, sigla);
      const expandido = autoExpandir || abertos.has(id);
      nos.push({ id, rotulo: sigla, tipo: "partido", pai: idCasa, total, expandido });
      arestas.push({ id: `${idCasa}->${id}`, origem: idCasa, destino: id });
      if (!expandido) continue;
      for (const p of daCasa.filter((x) => partidoDe(x) === sigla)) {
        const idPessoa = `pessoa:${p.slugSite}`;
        nos.push({
          id: idPessoa,
          rotulo: `${p.nome_publico} (${p.uf})`,
          tipo: "pessoa",
          pai: id,
          slug: p.slugSite,
        });
        arestas.push({ id: `${id}->${idPessoa}`, origem: id, destino: idPessoa });
      }
    }
  }
  return { nos, arestas };
}
