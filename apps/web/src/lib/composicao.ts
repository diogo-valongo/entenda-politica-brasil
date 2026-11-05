/** Composição de uma Casa legislativa por partido, para a barra de cadeiras. */

export interface MembroCasa {
  chave: string;
  nome: string;
  partido: string | null;
  /** Perfil no site ("/pessoa/...") ou página oficial da pessoa. */
  href?: string | null;
  foto?: string | null;
  meta?: string | null;
}

export const SEM_PARTIDO = "Sem partido";

export function agruparPorPartido(membros: MembroCasa[]): { sigla: string; membros: MembroCasa[] }[] {
  const grupos = new Map<string, MembroCasa[]>();
  for (const m of membros) {
    const sigla = m.partido || SEM_PARTIDO;
    grupos.set(sigla, [...(grupos.get(sigla) ?? []), m]);
  }
  return [...grupos.entries()]
    .map(([sigla, ms]) => ({ sigla, membros: ms.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")) }))
    .sort((a, b) => b.membros.length - a.membros.length || a.sigla.localeCompare(b.sigla, "pt-BR"));
}
