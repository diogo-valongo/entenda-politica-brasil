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

export interface Voto {
  id_parlamentar: string;
  nome: string;
  partido: string | null;
  uf: string | null;
  voto: string;
}

/** Uma linha de votacoes.jsonl (ver epb.modelo.Votacao). */
export interface Votacao {
  casa: Casa;
  id_externo: string;
  data: string;
  descricao: string;
  aprovada: boolean | null;
  proposicao: string;
  merito: boolean;
  votos: Voto[];
  orientacoes: Record<string, string>;
}

export type Categoria = "constitucional" | "legislativa" | "estrutural";
export type Status = "em_andamento" | "concluido";

/** Uma linha de proposicoes.jsonl (ver epb.modelo.Proposicao). */
export interface Proposicao {
  chave: string;
  sigla: string;
  numero: number;
  ano: number;
  ementa: string;
  categoria: Categoria;
  situacao: string | null;
  ids_externos: Partial<Record<Casa, string>>;
  /** Autores principais, na ordem de assinatura (coletas antigas não têm). */
  autores?: AutorProposicao[];
  /** Quem só assinou em apoio, como nas PECs. */
  outros_signatarios?: number;
  /** Classificações oficiais, como a Câmara e o Senado escrevem (coletas antigas não têm). */
  temas_oficiais?: string[];
  /** Temas do site que saem delas (ver lib/temas.ts), do mais relevante para o menos. */
  temas?: string[];
}

export interface AutorProposicao {
  nome: string;
  tipo: string;
  casa: Casa | null;
  id: string | null;
  partido: string | null;
  uf: string | null;
}

/** Resumo da cota parlamentar de uma pessoa (ver epb.despesas.resumir_pessoa). */
export interface ResumoDespesas {
  total: number;
  notas: number;
  por_ano: Record<string, number>;
  por_mes: Record<string, number>;
  por_tipo: { tipo: string; total: number }[];
  fornecedores: { nome: string; cnpj_cpf: string; total: number; notas: number }[];
  maiores: {
    data: string | null;
    tipo: string;
    fornecedor: string;
    cnpj_cpf: string;
    valor: number;
    url: string | null;
  }[];
}

interface ValoresEmenda {
  empenhado: number;
  pago: number;
}

/** Resumo das emendas de um parlamentar (ver epb.emendas.resumir_pessoa). */
export interface ResumoEmendas extends ValoresEmenda {
  emendas: number;
  por_ano: Record<string, ValoresEmenda>;
  por_tipo: ({ tipo: string } & ValoresEmenda)[];
  por_funcao: ({ funcao: string } & ValoresEmenda)[];
  localidades: ({ localidade: string } & ValoresEmenda)[];
  maiores: ({
    codigo: string | null;
    ano: number;
    tipo: string;
    funcao: string;
    localidade: string;
    url: string | null;
  } & ValoresEmenda)[];
}

/** Uma linha de executivo.jsonl (ver epb.fontes.siorg.Orgao). */
export interface OrgaoExecutivo {
  codigo: string;
  sigla: string;
  nome: string;
  tipo: "presidencia" | "ministerio" | "orgao_presidencia";
  /** Registro do órgão no SIORG (em formato de dados, não é uma página para ler). */
  url: string;
  /** Site oficial do órgão no gov.br, quando a lista de órgãos do gov.br o traz. */
  site?: string | null;
  /** Quem chefia o órgão; ausente quando nenhuma fonte trouxe o nome. */
  titular?: TitularExecutivo | null;
}

export interface TitularExecutivo {
  nome: string;
  cargo: string;
  /** Página de onde o nome foi lido. */
  url: string;
  /** planalto: lista do Planalto lida na coleta; pagina_orgao: página do próprio órgão;
   * conferido: cópia da lista do Planalto conferida à mão (content/executivo/governo.json). */
  fonte?: "planalto" | "pagina_orgao" | "conferido";
  /** Data da lista (planalto) ou da conferência (conferido), em AAAA-MM-DD. */
  data?: string | null;
}

/** Resumo em linguagem simples de uma proposição (ver epb.resumos). */
export interface ResumoProjeto {
  em_uma_frase: string;
  o_que_muda: string[];
  quem_e_afetado: string;
  termos: { termo: string; explicacao: string }[];
  /** Assunto principal escolhido pela IA entre os temas do site (resumos antigos podem não ter). */
  tema_principal?: string;
  /** A ementa que foi resumida: se a oficial mudou, o resumo não aparece. */
  ementa: string;
  base: "texto_integral" | "ementa";
  url_texto: string | null;
  modelo: string;
  gerado_em: string;
}

/** Uma candidatura do TSE (ver epb.tse.resumir_pessoa). Textos já em caixa de frase. */
export interface CandidaturaTse {
  ano: number;
  cargo: string;
  uf: string;
  municipio: string | null;
  partido: string | null;
  numero: string | null;
  nome_urna: string;
  resultado: string | null;
  situacao: string | null;
  eleito: boolean;
}

export interface BensTse {
  /** Total declarado em cada eleição, em reais da época (sem correção pela inflação). */
  por_ano: Record<string, number>;
  ultimo_ano: number;
  itens_total: number;
  itens: { tipo: string; descricao: string; valor: number }[];
}

/** Um registro no CEIS ou no CNEP (ver epb.sancoes). */
export interface Sancao {
  cadastro: "CEIS" | "CNEP";
  tipo: string;
  orgao: string;
  uf_orgao: string | null;
  inicio: string | null;
  fim: string | null;
  processo: string | null;
  fundamentacao: string | null;
  multa: number | null;
}

/** Uma linha de tse.json["pessoas"]. */
export interface ResumoTse {
  vinculo: "camara" | "tse_nome";
  nascimento: string | null;
  instrucao: string | null;
  ocupacao: string | null;
  primeira_candidatura: number;
  primeira_vitoria: number | null;
  vitorias: number;
  candidaturas: CandidaturaTse[];
  bens: BensTse | null;
  /** Ausente quando o Portal não respondeu na coleta; lista vazia quando nada foi achado. */
  sancoes?: Sancao[];
}
