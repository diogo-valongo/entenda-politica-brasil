/**
 * Cores das entidades que mais aparecem na seção Aprenda.
 *
 * Cada classe tem uma cor fixa no site inteiro (tokens --ent-* em globals.css), para que o
 * leitor aprenda a associar, por exemplo, âmbar ao Executivo e verde à Câmara. Câmara e Senado
 * usam as cores dos carpetes dos plenários.
 */
export type ClasseEntidade =
  | "legislativo"
  | "camara"
  | "senado"
  | "executivo"
  | "judiciario"
  | "controle";

export const CLASSES: Record<ClasseEntidade, { nome: string; descricao: string }> = {
  legislativo: { nome: "Legislativo", descricao: "Faz as leis e fiscaliza o governo" },
  camara: { nome: "Câmara", descricao: "Câmara dos Deputados: 513 deputados, representa a população" },
  senado: { nome: "Senado", descricao: "Senado Federal: 81 senadores, representa os estados" },
  executivo: { nome: "Executivo", descricao: "Governa e executa o orçamento" },
  judiciario: { nome: "Judiciário", descricao: "Julga conflitos e garante a Constituição" },
  controle: { nome: "Controle", descricao: "Órgãos que fiscalizam os poderes" },
};

export const ORDEM_CLASSES = Object.keys(CLASSES) as ClasseEntidade[];

/** Siglas de proposição, mostradas como selo com a explicação ao passar o mouse. */
export const SIGLAS: Record<string, string> = {
  PL: "Projeto de lei ordinária",
  PLP: "Projeto de lei complementar",
  PEC: "Proposta de emenda à Constituição",
  MPV: "Medida provisória",
  PLN: "Projeto de lei do Congresso Nacional (orçamento)",
  PLV: "Projeto de lei de conversão (medida provisória alterada pelo Congresso)",
};

/** Termos reconhecidos no texto. A busca diferencia maiúsculas e prefere o termo mais longo. */
const TERMOS: Record<string, ClasseEntidade> = {
  Legislativo: "legislativo",
  "Poder Legislativo": "legislativo",
  "Congresso Nacional": "legislativo",
  Congresso: "legislativo",
  "Assembleia Legislativa": "legislativo",
  Alerj: "legislativo",
  "deputados estaduais": "legislativo",
  "deputado estadual": "legislativo",
  "assembleias legislativas": "legislativo",
  "Câmara Legislativa": "legislativo",
  "Câmara de Vereadores": "legislativo",
  "Câmara Municipal": "legislativo",
  "Câmaras Municipais": "legislativo",
  vereadores: "legislativo",
  "Comissão Mista de Orçamento": "legislativo",
  "Câmara dos Deputados": "camara",
  Câmara: "camara",
  deputados: "camara",
  "deputados federais": "camara",
  "Senado Federal": "senado",
  Senado: "senado",
  senadores: "senado",
  Executivo: "executivo",
  "Poder Executivo": "executivo",
  "Presidente da República": "executivo",
  "presidente da República": "executivo",
  Governador: "executivo",
  governador: "executivo",
  governadores: "executivo",
  Prefeito: "executivo",
  prefeito: "executivo",
  prefeitos: "executivo",
  Judiciário: "judiciario",
  "Poder Judiciário": "judiciario",
  "Supremo Tribunal Federal": "judiciario",
  STF: "judiciario",
  STJ: "judiciario",
  TSE: "judiciario",
  TST: "judiciario",
  STM: "judiciario",
  "Tribunais superiores": "judiciario",
  "tribunais superiores": "judiciario",
  "Tribunal de Justiça": "judiciario",
  "TJ-RJ": "judiciario",
  "Justiça Federal": "judiciario",
  CNJ: "judiciario",
  "Conselho Nacional de Justiça": "judiciario",
  "Ministério Público": "controle",
  "procurador-geral da República": "controle",
  "Procuradoria-Geral da República": "controle",
  "Tribunal de Contas da União": "controle",
  "Tribunal de Contas": "controle",
  "Tribunal de Contas do Estado": "controle",
  "Tribunal de Contas do Município": "controle",
  "TCM-Rio": "controle",
  "TCE-RJ": "controle",
  "MP-RJ": "controle",
  TCU: "controle",
  CGU: "controle",
  "Controladoria-Geral da União": "controle",
  "Polícia Federal": "controle",
};

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const BUSCA = new RegExp(
  `(?<![\\p{L}\\p{N}-])(${[...Object.keys(TERMOS), ...Object.keys(SIGLAS)]
    .sort((a, b) => b.length - a.length)
    .map(escapar)
    .join("|")})(?![\\p{L}\\p{N}-])`,
  "gu",
);

/** Classe de um texto que é exatamente um termo conhecido, como o título "Legislativo". */
export function classeDoTermo(texto: string): ClasseEntidade | undefined {
  return TERMOS[texto.trim()];
}

/** Dentro destas tags o texto fica como está: links, títulos e código. */
const PULAR = /^<(\/?)(a|h[1-6]|code|pre|abbr)\b/i;

/** Cada termo é marcado só na primeira vez em que aparece em cada bloco, para não poluir o texto. */
const BLOCO = /^<(p|li|td|th|blockquote)\b/i;

/**
 * Marca as entidades conhecidas num HTML já gerado. Só mexe nos trechos de texto, nunca dentro
 * de tags ou atributos. Devolve o HTML e as classes encontradas, para montar a legenda.
 */
export function marcarEntidades(html: string): { html: string; classes: ClasseEntidade[] } {
  const achadas = new Set<ClasseEntidade>();
  let profundidade = 0;
  let vistos = new Set<string>();
  const saida = html.split(/(<[^>]*>)/).map((pedaco) => {
    if (pedaco.startsWith("<")) {
      const m = pedaco.match(PULAR);
      if (m) profundidade = Math.max(0, profundidade + (m[1] ? -1 : 1));
      if (BLOCO.test(pedaco)) vistos = new Set();
      return pedaco;
    }
    if (profundidade > 0) return pedaco;
    return pedaco.replace(BUSCA, (termo) => {
      if (vistos.has(termo)) return termo;
      vistos.add(termo);
      if (SIGLAS[termo]) return `<abbr class="sigla" title="${SIGLAS[termo]}">${termo}</abbr>`;
      const classe = TERMOS[termo];
      achadas.add(classe);
      return `<span class="ent ent-${classe}" title="${CLASSES[classe].nome}: ${CLASSES[classe].descricao}">${termo}</span>`;
    });
  });
  return { html: saida.join(""), classes: ORDEM_CLASSES.filter((c) => achadas.has(c)) };
}
