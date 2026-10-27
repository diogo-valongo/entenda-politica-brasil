/**
 * Calendário político: datas fixas das decisões públicas federais, tiradas da Constituição,
 * da Lei de Responsabilidade Fiscal (LRF) e da Lei das Eleições (Lei 9.504/1997).
 *
 * As regras geram as datas de qualquer ano, então o calendário não precisa ser atualizado à mão.
 * Prazos do orçamento seguem o ADCT, art. 35, enquanto a lei complementar do art. 165, § 9º,
 * não for editada.
 */
import type { ClasseEntidade } from "@/lib/entidades";

export type Categoria = "congresso" | "governo" | "orcamento" | "eleicoes";

export const CATEGORIAS: Record<Categoria, { nome: string; classe: ClasseEntidade }> = {
  congresso: { nome: "Congresso", classe: "legislativo" },
  governo: { nome: "Governo", classe: "executivo" },
  orcamento: { nome: "Orçamento", classe: "controle" },
  eleicoes: { nome: "Eleições", classe: "judiciario" },
};

export interface Evento {
  id: string;
  /** Data ISO (AAAA-MM-DD) do início. */
  data: string;
  /** Data ISO do fim, para períodos como o recesso. */
  fim?: string;
  titulo: string;
  descricao: string;
  /** Por que vale prestar atenção. */
  atencao?: string;
  categoria: Categoria;
  fonte: string;
}

type Regra = Omit<Evento, "data" | "fim" | "id"> & {
  id: string;
  /** Anos em que acontece. Sem filtro, todo ano. */
  quando?: (ano: number) => boolean;
  /** Mês e dia (ou função para datas móveis, como "primeiro domingo de outubro"). */
  dia: [number, number] | ((ano: number) => [number, number]);
  ate?: [number, number];
};

const eleicaoGeral = (ano: number) => ano % 4 === 2; // 2026, 2030...
const eleicaoMunicipal = (ano: number) => ano % 4 === 0; // 2028, 2032...
const anoDeEleicao = (ano: number) => ano % 2 === 0;
const posseGeral = (ano: number) => ano % 4 === 3; // 2027, 2031...
const posseMunicipal = (ano: number) => ano % 4 === 1; // 2029, 2033...
const anoImpar = (ano: number) => ano % 2 === 1;

/** Dia do mês do n-ésimo domingo (n = -1 para o último). */
function domingo(ano: number, mes: number, n: number): [number, number] {
  if (n > 0) {
    const primeiro = new Date(Date.UTC(ano, mes - 1, 1)).getUTCDay();
    return [mes, 1 + ((7 - primeiro) % 7) + (n - 1) * 7];
  }
  const ultimoDia = new Date(Date.UTC(ano, mes, 0));
  return [mes, ultimoDia.getUTCDate() - ultimoDia.getUTCDay()];
}

const REGRAS: Regra[] = [
  {
    id: "posse-prefeitos",
    dia: [1, 1],
    quando: posseMunicipal,
    titulo: "Posse de prefeitos e vereadores",
    descricao: "Começam os mandatos municipais eleitos em outubro.",
    categoria: "governo",
    fonte: "Constituição, art. 29, III",
  },
  {
    id: "posse-presidente",
    dia: [1, 5],
    quando: posseGeral,
    titulo: "Posse do presidente da República",
    descricao: "O presidente e o vice eleitos tomam posse no Congresso Nacional.",
    atencao: "Nos primeiros dias saem as nomeações dos ministros e as primeiras medidas provisórias.",
    categoria: "governo",
    fonte: "Constituição, art. 82 (EC 111/2021)",
  },
  {
    id: "posse-governadores",
    dia: [1, 6],
    quando: posseGeral,
    titulo: "Posse dos governadores",
    descricao: "Governadores e vices eleitos assumem os estados e o Distrito Federal.",
    categoria: "governo",
    fonte: "Constituição, art. 28 (EC 111/2021)",
  },
  {
    id: "posse-parlamentares",
    dia: [2, 1],
    quando: posseGeral,
    titulo: "Posse de deputados e senadores",
    descricao: "Começa a nova legislatura, com os parlamentares eleitos em outubro.",
    categoria: "congresso",
    fonte: "Constituição, art. 57, § 4º",
  },
  {
    id: "mesas",
    dia: [2, 1],
    quando: anoImpar,
    titulo: "Eleição dos presidentes da Câmara e do Senado",
    descricao: "Cada Casa elege sua Mesa para dois anos. O presidente da Casa decide o que entra em votação.",
    atencao: "É uma das escolhas mais importantes do ano: quem preside a Casa controla a pauta.",
    categoria: "congresso",
    fonte: "Constituição, art. 57, § 4º",
  },
  {
    id: "abertura",
    dia: [2, 2],
    titulo: "Abertura do ano legislativo",
    descricao: "O Congresso volta do recesso. O presidente da República envia uma mensagem com as prioridades do governo.",
    atencao: "A mensagem mostra quais projetos o governo vai tentar aprovar no ano.",
    categoria: "congresso",
    fonte: "Constituição, art. 57 e art. 84, XI",
  },
  {
    id: "metas-fev",
    dia: (ano) => [2, ano % 4 === 0 ? 29 : 28],
    titulo: "Prestação de contas das metas fiscais",
    descricao: "O Ministério da Fazenda apresenta ao Congresso, em audiência pública, se as metas fiscais estão sendo cumpridas. Acontece até o fim de fevereiro, maio e setembro.",
    categoria: "orcamento",
    fonte: "Lei de Responsabilidade Fiscal, art. 9º, § 4º",
  },
  {
    id: "contas-presidente",
    dia: (ano) => [4, ano % 4 === 0 ? 2 : 3],
    titulo: "Prazo das contas do presidente",
    descricao: "O presidente presta contas do ano anterior ao Congresso, até 60 dias depois da abertura do ano legislativo. O TCU dá um parecer e o Congresso julga.",
    categoria: "governo",
    fonte: "Constituição, art. 84, XXIV, e art. 71, I",
  },
  {
    id: "ldo-envio",
    dia: [4, 15],
    titulo: "Governo envia a LDO",
    descricao: "Chega ao Congresso o projeto da Lei de Diretrizes Orçamentárias, que define as metas e regras do orçamento do ano seguinte.",
    atencao: "A LDO decide, por exemplo, a meta de déficit e as regras das emendas parlamentares.",
    categoria: "orcamento",
    fonte: "ADCT, art. 35, § 2º, II",
  },
  {
    id: "metas-mai",
    dia: [5, 31],
    titulo: "Prestação de contas das metas fiscais",
    descricao: "Segunda audiência do ano sobre o cumprimento das metas fiscais.",
    categoria: "orcamento",
    fonte: "Lei de Responsabilidade Fiscal, art. 9º, § 4º",
  },
  {
    id: "ldo-votacao",
    dia: [7, 17],
    titulo: "Prazo para votar a LDO",
    descricao: "Último dia do primeiro semestre legislativo. Em tese, o Congresso não pode entrar em recesso sem aprovar a LDO.",
    atencao: "Semanas de muitas votações seguidas, quando projetos polêmicos costumam ser pautados.",
    categoria: "orcamento",
    fonte: "Constituição, art. 57, § 2º",
  },
  {
    id: "recesso-julho",
    dia: [7, 18],
    ate: [7, 31],
    titulo: "Recesso de meio de ano",
    descricao: "O Congresso não faz sessões de votação, salvo convocação extraordinária.",
    categoria: "congresso",
    fonte: "Constituição, art. 57",
  },
  {
    id: "convencoes",
    dia: [7, 20],
    ate: [8, 5],
    quando: anoDeEleicao,
    titulo: "Convenções partidárias",
    descricao: "Os partidos escolhem seus candidatos e as alianças.",
    categoria: "eleicoes",
    fonte: "Lei 9.504/1997, art. 8º",
  },
  {
    id: "registro",
    dia: [8, 15],
    quando: anoDeEleicao,
    titulo: "Prazo de registro das candidaturas",
    descricao: "Os partidos registram os candidatos na Justiça Eleitoral. Os dados, inclusive bens declarados, ficam públicos no site do TSE.",
    categoria: "eleicoes",
    fonte: "Lei 9.504/1997, art. 11",
  },
  {
    id: "propaganda",
    dia: [8, 16],
    quando: anoDeEleicao,
    titulo: "Começa a propaganda eleitoral",
    descricao: "Candidatos podem pedir voto nas ruas e na internet. O horário eleitoral gratuito no rádio e na TV começa cerca de cinco semanas antes da eleição.",
    categoria: "eleicoes",
    fonte: "Lei 9.504/1997, arts. 36 e 47",
  },
  {
    id: "ploa",
    dia: [8, 31],
    titulo: "Governo envia o orçamento",
    descricao: "Chega ao Congresso o projeto da Lei Orçamentária Anual (LOA) do ano seguinte. No primeiro ano de cada mandato presidencial, chega junto o Plano Plurianual (PPA) de quatro anos.",
    atencao: "Começa a disputa pelas emendas parlamentares na Comissão Mista de Orçamento.",
    categoria: "orcamento",
    fonte: "ADCT, art. 35, § 2º, I e III",
  },
  {
    id: "metas-set",
    dia: [9, 30],
    titulo: "Prestação de contas das metas fiscais",
    descricao: "Terceira audiência do ano sobre o cumprimento das metas fiscais.",
    categoria: "orcamento",
    fonte: "Lei de Responsabilidade Fiscal, art. 9º, § 4º",
  },
  {
    id: "eleicao-geral",
    dia: (ano) => domingo(ano, 10, 1),
    quando: eleicaoGeral,
    titulo: "Eleições gerais, 1º turno",
    descricao: "Eleição de presidente, governadores, senadores, deputados federais e estaduais.",
    categoria: "eleicoes",
    fonte: "Constituição, art. 77",
  },
  {
    id: "eleicao-municipal",
    dia: (ano) => domingo(ano, 10, 1),
    quando: eleicaoMunicipal,
    titulo: "Eleições municipais, 1º turno",
    descricao: "Eleição de prefeitos e vereadores.",
    categoria: "eleicoes",
    fonte: "Constituição, art. 29, II",
  },
  {
    id: "segundo-turno",
    dia: (ano) => domingo(ano, 10, -1),
    quando: anoDeEleicao,
    titulo: "Eleições, 2º turno",
    descricao: "Onde nenhum candidato a cargo executivo teve mais da metade dos votos válidos.",
    categoria: "eleicoes",
    fonte: "Constituição, art. 77, § 3º",
  },
  {
    id: "fim-sessao",
    dia: [12, 22],
    titulo: "Fim do ano legislativo e prazo do orçamento",
    descricao: "Último dia de sessões do ano. O orçamento do ano seguinte deve ser aprovado e enviado à sanção até aqui.",
    atencao: "Fim de ano concentra votações rápidas, às vezes de madrugada. Vale acompanhar a pauta de perto.",
    categoria: "orcamento",
    fonte: "Constituição, art. 57, e ADCT, art. 35, § 2º, III",
  },
  {
    id: "recesso-fim",
    dia: [12, 23],
    ate: [2, 1],
    titulo: "Recesso de fim de ano",
    descricao: "O Congresso não faz sessões de votação até 1º de fevereiro, salvo convocação extraordinária.",
    categoria: "congresso",
    fonte: "Constituição, art. 57",
  },
];

const iso = (ano: number, [mes, dia]: [number, number]) =>
  `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;

/** Eventos que começam no ano dado, em ordem de data. */
export function eventosDoAno(ano: number): Evento[] {
  return REGRAS.filter((r) => !r.quando || r.quando(ano))
    .map(({ quando: _q, dia, ate, ...resto }) => {
      const inicio = typeof dia === "function" ? dia(ano) : dia;
      const fim = ate && (ate[0] < inicio[0] ? iso(ano + 1, ate) : iso(ano, ate));
      return { ...resto, id: `${resto.id}-${ano}`, data: iso(ano, inicio), fim };
    })
    .sort((a, b) => a.data.localeCompare(b.data));
}

/** Eventos dos próximos `meses` a partir de `hoje` (ISO), inclusive os que ainda estão em curso. */
export function proximosEventos(hoje: string, meses = 12): Evento[] {
  const ano = Number(hoje.slice(0, 4));
  const limite = new Date(`${hoje}T00:00:00Z`);
  limite.setUTCMonth(limite.getUTCMonth() + meses);
  const fimJanela = limite.toISOString().slice(0, 10);
  return [ano - 1, ano, ano + 1, ano + 2]
    .flatMap(eventosDoAno)
    .filter((e) => (e.fim ?? e.data) >= hoje && e.data <= fimJanela);
}

/** Arquivo .ics (iCalendar) com os eventos, para importar no Google Agenda, Outlook ou celular. */
export function gerarIcs(eventos: Evento[]): string {
  const dia = (d: string) => d.replaceAll("-", "");
  const diaSeguinte = (d: string) => {
    const x = new Date(`${d}T00:00:00Z`);
    x.setUTCDate(x.getUTCDate() + 1);
    return dia(x.toISOString().slice(0, 10));
  };
  const escapar = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
  const linhas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Entenda Politica Brasil//Calendario politico//PT",
    "CALSCALE:GREGORIAN",
  ];
  for (const e of eventos) {
    linhas.push(
      "BEGIN:VEVENT",
      `UID:${e.id}@entenda-politica-brasil`,
      `DTSTAMP:${dia(e.data)}T000000Z`,
      `DTSTART;VALUE=DATE:${dia(e.data)}`,
      `DTEND;VALUE=DATE:${diaSeguinte(e.fim ?? e.data)}`,
      `SUMMARY:${escapar(e.titulo)}`,
      `DESCRIPTION:${escapar(`${e.descricao}${e.atencao ? ` ${e.atencao}` : ""} Fonte: ${e.fonte}.`)}`,
      "END:VEVENT",
    );
  }
  linhas.push("END:VCALENDAR");
  return linhas.join("\r\n");
}
