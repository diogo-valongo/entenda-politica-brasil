/**
 * O que cada código de voto quer dizer e como escrever ao parlamentar sobre ele.
 *
 * A Câmara registra poucos valores (Sim, Não, Abstenção, Obstrução, Artigo 17). O Senado usa
 * siglas para quem não votou: os textos abaixo vêm do campo descricaoVotoParlamentar da API
 * /votacao do Senado, conferidos nas amostras de 2026. Um código fora desta lista aparece como
 * a Casa o escreveu, com o aviso de que o site ainda não o traduz.
 */
import type { Casa } from "./tipos";

/** Agrupa os códigos pelo que importa para o cidadão: votou, não quis votar ou não estava. */
export type ClasseVoto = "sim" | "nao" | "absteve" | "presente" | "ausente" | "justificado" | "presidindo" | "outro";

export interface SignificadoVoto {
  rotulo: string;
  explicacao: string;
  classe: ClasseVoto;
  /** Para ausências justificadas: o motivo em poucas palavras, usado na mensagem. */
  motivo?: string;
}

const CODIGOS: Record<string, SignificadoVoto> = {
  sim: { rotulo: "Sim", explicacao: "Votou a favor do que estava em votação.", classe: "sim" },
  não: { rotulo: "Não", explicacao: "Votou contra o que estava em votação.", classe: "nao" },
  abstenção: {
    rotulo: "Abstenção",
    explicacao: "Estava presente e registrou que não toma partido. Conta para o quórum, não para o placar.",
    classe: "absteve",
  },
  obstrução: {
    rotulo: "Obstrução",
    explicacao:
      "Estratégia para tentar derrubar a sessão: o parlamentar está presente, mas não é contado para o quórum. Costuma ser orientação do partido.",
    classe: "absteve",
  },
  "artigo 17": {
    rotulo: "Art. 17",
    explicacao: "Presidia a sessão da Câmara. Pelo Regimento (art. 17), o presidente só vota para desempatar.",
    classe: "presidindo",
  },
  "presidente (art. 51 risf)": {
    rotulo: "Presidindo",
    explicacao: "Presidia a sessão do Senado. Pelo Regimento (art. 51), quem preside não vota, salvo exceções.",
    classe: "presidindo",
  },
  "p-nrv": {
    rotulo: "P-NRV",
    explicacao: "Presente, não registrou voto: marcou presença na sessão, mas não votou nesta votação.",
    classe: "presente",
  },
  ncom: {
    rotulo: "NCom",
    explicacao: "Não compareceu, sem justificativa registrada para esta sessão.",
    classe: "ausente",
  },
  ap: {
    rotulo: "AP",
    explicacao: "Ausente por atividade parlamentar: estava em outra tarefa do mandato, com justificativa aceita pelo Senado.",
    classe: "justificado",
    motivo: "atividade parlamentar",
  },
  mis: {
    rotulo: "MIS",
    explicacao: "Ausente em missão oficial do Senado, no país ou no exterior.",
    classe: "justificado",
    motivo: "missão oficial",
  },
  ls: { rotulo: "LS", explicacao: "Ausente por licença para tratar da saúde.", classe: "justificado", motivo: "licença saúde" },
  lp: { rotulo: "LP", explicacao: "Ausente por licença particular (para tratar de interesse próprio).", classe: "justificado", motivo: "licença particular" },
  lap: { rotulo: "LAP", explicacao: "Ausente por licença paternidade ou ao adotante.", classe: "justificado", motivo: "licença paternidade" },
  votou: {
    rotulo: "Votou",
    explicacao: "Votação secreta: o Senado registra que votou, mas não como votou.",
    classe: "outro",
  },
};

const chave = (voto: string) => voto.trim().toLowerCase().replace(/^art\.?\s*17$/, "artigo 17");

export function significadoVoto(voto: string, casa?: Casa): SignificadoVoto {
  return (
    CODIGOS[chave(voto)] ?? {
      rotulo: voto.trim() || "Sem registro",
      explicacao: `Código registrado ${casa === "senado" ? "pelo Senado" : casa === "camara" ? "pela Câmara" : "pela Casa"} que o site ainda não traduz. Veja a votação na página oficial.`,
      classe: "outro",
    }
  );
}

/** A legenda mostra só os códigos que aparecem na lista, na ordem em que fazem sentido. */
const ORDEM: ClasseVoto[] = ["sim", "nao", "absteve", "presente", "presidindo", "ausente", "justificado", "outro"];

export function legendaVotos(votos: { voto: string; casa?: Casa }[]): SignificadoVoto[] {
  const vistos = new Map<string, SignificadoVoto>();
  for (const v of votos) {
    const s = significadoVoto(v.voto, v.casa);
    if (!vistos.has(s.rotulo)) vistos.set(s.rotulo, s);
  }
  return [...vistos.values()].sort((a, b) => ORDEM.indexOf(a.classe) - ORDEM.indexOf(b.classe));
}

/**
 * A orientação da bancada do partido na votação, quando a Câmara publicou.
 * As chaves vêm como a Câmara escreve ("PL", "Federação PT-PCdoB-PV", "Governo").
 */
export function orientacaoDoPartido(orientacoes: Record<string, string>, partido: string | null): string | null {
  if (!partido) return null;
  const alvo = partido.toUpperCase();
  for (const [bancada, o] of Object.entries(orientacoes)) {
    const partes = bancada.toUpperCase().split(/[\s/-]+/);
    if (bancada.toUpperCase() === alvo || partes.includes(alvo)) return o;
  }
  return null;
}

/* ---------- Mensagem sobre um voto ---------- */
/*
 * Mesmo formato dos modelos de "Escreva para" (ModeloPedido em lib/mensagem.ts): cada intenção
 * tem assunto, pedido, como encaixar o motivo e fechamento próprios. A diferença é que aqui o
 * voto já aconteceu, então o texto começa contando o fato (data, Casa, como votou).
 */

export type Intencao = "agradecer" | "discordar" | "explicar" | "posicao" | "presenca";

export interface ModeloVoto {
  rotulo: string;
  perguntaMotivo: string;
  exemploMotivo: string;
  assunto: (proposta: string) => string;
  pedido: string;
  motivo: (texto: string) => string;
  fechamento: string;
}

export const INTENCOES: Record<Intencao, ModeloVoto> = {
  agradecer: {
    rotulo: "Concordo com o voto",
    perguntaMotivo: "Por que você concorda (opcional)",
    exemploMotivo: "Ex.: a mudança ajuda quem depende de…",
    assunto: (p) => `Obrigado pelo seu voto: ${p}`,
    pedido: "Concordo com o seu voto e escrevo para agradecer.",
    motivo: (t) => `Apoio essa decisão porque ${t}`,
    fechamento: "Peço que mantenha essa posição nas próximas etapas da proposta. Vou continuar acompanhando.",
  },
  discordar: {
    rotulo: "Discordo do voto",
    perguntaMotivo: "Por que você discorda (opcional)",
    exemploMotivo: "Ex.: a medida prejudica quem…",
    assunto: (p) => `Discordo do seu voto: ${p}`,
    pedido: "Respeitosamente, discordo do seu voto.",
    motivo: (t) => `Discordo porque ${t}`,
    fechamento:
      "Peço que explique publicamente os motivos desse voto e que reveja a posição nas próximas etapas da proposta. Vou acompanhar como o(a) senhor(a) vai votar.",
  },
  explicar: {
    rotulo: "Quero entender o voto",
    perguntaMotivo: "O que você quer entender (opcional)",
    exemploMotivo: "Ex.: como essa proposta afeta…",
    assunto: (p) => `Pedido de explicação sobre o seu voto: ${p}`,
    pedido: "Gostaria de entender os motivos dessa decisão.",
    motivo: (t) => `Pergunto porque ${t}`,
    fechamento:
      "Uma resposta direta ou uma publicação nos seus canais oficiais já ajudaria os eleitores a entender o seu trabalho. Agradeço desde já.",
  },
  posicao: {
    rotulo: "Quero saber a posição",
    perguntaMotivo: "Por que isso importa para você (opcional)",
    exemploMotivo: "Ex.: o tema afeta diretamente…",
    assunto: (p) => `Qual é a sua posição sobre ${p}?`,
    pedido: "Como o seu voto não ficou registrado como Sim ou Não, gostaria de saber qual é a sua posição sobre essa proposta.",
    motivo: (t) => `Pergunto porque ${t}`,
    fechamento: "Peço que torne pública a sua posição. Agradeço se puder me responder.",
  },
  presenca: {
    rotulo: "Cobrar presença",
    perguntaMotivo: "Por que essa votação importava (opcional)",
    exemploMotivo: "Ex.: era uma votação decisiva para…",
    assunto: (p) => `Sua ausência na votação: ${p}`,
    pedido:
      "Votar em Plenário é uma das principais tarefas do mandato, e o registro oficial não traz justificativa para essa ausência.",
    motivo: (t) => `Isso me preocupa porque ${t}`,
    fechamento: "Peço que explique o motivo e que esteja presente nas próximas votações. Agradeço se puder me responder.",
  },
};

/** Quais mensagens fazem sentido para cada tipo de voto. A primeira é a sugerida. */
export function intencoesPara(classe: ClasseVoto): Intencao[] {
  switch (classe) {
    case "sim":
    case "nao":
      return ["explicar", "agradecer", "discordar"];
    case "absteve":
    case "presente":
      return ["explicar", "posicao"];
    case "ausente":
      return ["presenca", "posicao"];
    default:
      return ["posicao"];
  }
}

export interface VotoMensagem {
  destinatario: string;
  cargo: string;
  proposta: string;
  ementa: string;
  data: string; // AAAA-MM-DD
  casa: Casa;
  voto: string;
}

export interface Remetente {
  nome: string;
  cidade: string;
  motivo: string;
}

const dataBr = (iso: string) => iso.split("-").reverse().join("/");

function tratamento(cargo: string): string {
  if (/senador/i.test(cargo)) return "Senador(a)";
  if (/deputad/i.test(cargo)) return "Deputado(a)";
  return "";
}

/** Tira pontuação final e minúscula inicial do motivo para encaixá-lo depois de "porque". */
function ajustarMotivo(texto: string): string {
  const t = texto.trim().replace(/^porque\s+/i, "");
  const frase = t.charAt(0).toLowerCase() + t.slice(1);
  return /[.!?…]$/.test(frase) ? frase : `${frase}.`;
}

/** Descreve o voto em palavras, para a frase do fato ("o(a) senhor(a) votou Não"). */
function comoVotou(v: VotoMensagem, s: SignificadoVoto): string {
  switch (s.classe) {
    case "sim":
      return "votou Sim";
    case "nao":
      return "votou Não";
    case "absteve":
      return `registrou ${s.rotulo.toLowerCase()}`;
    case "presente":
      return "estava presente, mas não registrou voto";
    case "ausente":
      return "não compareceu à votação";
    case "presidindo":
      return "presidia a sessão e por isso não votou";
    case "justificado":
      return `não votou (ausência registrada como ${s.motivo ?? s.rotulo})`;
    default:
      return `teve o voto registrado como "${v.voto}"`;
  }
}

/** Monta assunto e texto curtos e educados, já com a premissa do voto contada. */
export function mensagemSobreVoto(
  v: VotoMensagem,
  intencao: Intencao,
  r: Remetente,
): { assunto: string; corpo: string } {
  const modelo = INTENCOES[intencao];
  const s = significadoVoto(v.voto, v.casa);
  const casa = v.casa === "senado" ? "no Senado" : "na Câmara";
  const ementa = v.ementa.trim();
  const resumo = ementa.length > 220 ? `${ementa.slice(0, 217).trimEnd()}…` : ementa;
  const nome = r.nome.trim() || "[seu nome]";
  const saudacao = [tratamento(v.cargo), v.destinatario.trim()].filter(Boolean).join(" ") || "parlamentar";

  const corpo = [
    `Prezado(a) ${saudacao},`,
    "",
    `Meu nome é ${nome} e sou eleitor(a) em ${r.cidade.trim() || "[sua cidade e estado]"}.`,
    "",
    `Em ${dataBr(v.data)}, ${casa}, na votação da proposta ${v.proposta}, o(a) senhor(a) ${comoVotou(v, s)}.` +
      (resumo ? ` A proposta trata de: ${resumo}` : ""),
    "",
    modelo.pedido,
    ...(r.motivo.trim() ? ["", modelo.motivo(ajustarMotivo(r.motivo))] : []),
    "",
    modelo.fechamento,
    "",
    "Atenciosamente,",
    nome,
  ].join("\n");
  return { assunto: modelo.assunto(v.proposta), corpo };
}
