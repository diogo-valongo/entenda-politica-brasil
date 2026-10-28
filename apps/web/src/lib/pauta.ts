import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { pastaDados } from "./dados";
import { carregarProjetos, slugProposicao } from "./projetos";
import type { Casa } from "./tipos";

/** Um item de pauta (ver epb.fontes.pauta.ItemPauta). */
export interface ItemPauta {
  titulo: string;
  sigla: string;
  numero: number;
  ano: number;
  ementa: string | null;
  regime: string | null;
  urgencia: boolean;
  pedido_urgencia: boolean;
  relator: string | null;
  url: string | null;
  /** Página do projeto aqui no site, quando ele já foi votado e está em /projetos. */
  paginaSite?: string;
}

export interface SessaoPauta {
  casa: Casa;
  id_externo: string;
  data: string;
  hora: string | null;
  tipo: string;
  situacao: string;
  url: string | null;
  itens: ItemPauta[];
  comunicado: string | null;
}

export interface BasePauta {
  sessoes: SessaoPauta[];
  coletadoEm: string | null;
}

let cache: BasePauta | null = null;

/** Pauta do Plenário coletada por `epb coletar-pauta`, ligada às páginas de projetos do site. */
export function carregarPauta(): BasePauta {
  if (cache) return cache;
  const pasta = pastaDados();
  const arquivo = path.join(pasta, "pauta.json");
  const metaArq = path.join(pasta, "pauta.meta.json");
  const sessoes: SessaoPauta[] = existsSync(arquivo) ? JSON.parse(readFileSync(arquivo, "utf-8")).sessoes : [];
  const noSite = new Set(carregarProjetos().proposicoes.map((p) => p.chave));
  for (const s of sessoes) {
    for (const item of s.itens) {
      const chave = `${item.sigla}-${item.numero}-${item.ano}`;
      if (noSite.has(chave)) item.paginaSite = `/projetos/${slugProposicao(chave)}/`;
    }
  }
  cache = {
    sessoes,
    coletadoEm: existsSync(metaArq) ? JSON.parse(readFileSync(metaArq, "utf-8")).coletado_em : null,
  };
  return cache;
}
