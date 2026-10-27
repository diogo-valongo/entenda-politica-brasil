export type Casa = "camara" | "senado";

/** Um registro de pipelines/dados/normalizado/<fonte>.jsonl (ver epb.modelo.Parlamentar). */
export interface ParlamentarBruto {
  fonte: Casa;
  id_externo: string;
  nome_publico: string;
  nome_civil: string | null;
  partido: string | null;
  uf: string;
  cargo: string;
  inicio_mandato: string;
  fim_mandato: string | null;
  url_foto: string | null;
  email: string | null;
  extras: Record<string, unknown>;
  slug: string;
}

export interface Parlamentar extends ParlamentarBruto {
  /** Slug único no site; difere de `slug` só quando dois nomes colidem. */
  slugSite: string;
}

export interface MetaFonte {
  fonte: Casa;
  coletado_em: string | null;
  urls: string[];
}

export interface BaseDados {
  parlamentares: Parlamentar[];
  meta: Partial<Record<Casa, MetaFonte>>;
  /** true quando o build não encontrou a coleta real e usou os dados de exemplo. */
  exemplo: boolean;
}
