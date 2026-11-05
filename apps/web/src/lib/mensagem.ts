/**
 * Modelos de mensagem a um parlamentar, usados no perfil (“Escreva para…”).
 *
 * Cada pedido tem o seu próprio texto: assunto, pedido, como apresentar o motivo e
 * fechamento. Para criar um pedido novo (por exemplo, a partir de um voto já dado),
 * basta acrescentar uma entrada em POSICOES seguindo o mesmo formato.
 */
export interface ModeloPedido {
  /** Texto do botão no formulário. */
  rotulo: string;
  /** Rótulo do campo de motivo, já adaptado ao pedido. */
  perguntaMotivo: string;
  /** Exemplo mostrado dentro do campo de motivo. */
  exemploMotivo: string;
  assunto: (proposta: string) => string;
  /** Parágrafo que diz o que se pede. */
  pedido: (proposta: string) => string;
  /** Como o motivo escrito pela pessoa entra no texto. */
  motivo: (texto: string) => string;
  /** Parágrafo final, antes da assinatura. */
  fechamento: string;
}

export const POSICOES = {
  apoiar: {
    rotulo: "Votar a favor",
    perguntaMotivo: "Por que você apoia, em uma ou duas frases (opcional)",
    exemploMotivo: "Ex.: a mudança ajuda as famílias da minha cidade porque…",
    assunto: (p) => `Peço seu voto a favor: ${p}`,
    pedido: (p) => `Escrevo para pedir que vote a favor da proposta ${p}.`,
    motivo: (t) => `Apoio essa proposta porque ${t}`,
    fechamento:
      "Se puder, me conte se pretende votar a favor. Vou acompanhar a votação e reconhecer o seu voto.",
  },
  contra: {
    rotulo: "Votar contra",
    perguntaMotivo: "Por que você é contra, em uma ou duas frases (opcional)",
    exemploMotivo: "Ex.: a medida prejudica quem depende de…",
    assunto: (p) => `Peço seu voto contra: ${p}`,
    pedido: (p) => `Sou contra a proposta ${p} e escrevo para pedir que vote contra ela.`,
    motivo: (t) => `Sou contra porque ${t}`,
    fechamento:
      "Vou acompanhar como o(a) senhor(a) vai votar. Agradeço se puder me dizer qual é a sua posição e o que pretende fazer.",
  },
  pautar: {
    rotulo: "Colocar em votação",
    perguntaMotivo: "Por que ela precisa ser votada logo (opcional)",
    exemploMotivo: "Ex.: está parada há anos e o problema continua…",
    assunto: (p) => `Peço que ${p} seja colocada em votação`,
    pedido: (p) =>
      `Escrevo para pedir que trabalhe para que a proposta ${p} seja colocada em votação, pedindo sua inclusão na pauta e cobrando o andamento nas comissões e na Mesa.`,
    motivo: (t) => `Considero urgente porque ${t}`,
    fechamento: "Agradeço se puder me dizer o que pretende fazer para que ela avance.",
  },
  explicar: {
    rotulo: "Explicar o voto",
    perguntaMotivo: "O que você quer entender, em uma ou duas frases (opcional)",
    exemploMotivo: "Ex.: quero entender como essa proposta afeta…",
    assunto: (p) => `Pedido de explicação sobre o seu voto: ${p}`,
    pedido: (p) =>
      `Escrevo para pedir que explique publicamente sua posição sobre a proposta ${p}: como votou ou pretende votar, e por quê.`,
    motivo: (t) => `Pergunto porque ${t}`,
    fechamento:
      "Uma resposta direta ou uma publicação nos seus canais oficiais já ajudaria os eleitores a entender o seu trabalho. Agradeço desde já.",
  },
} as const satisfies Record<string, ModeloPedido>;

export type Posicao = keyof typeof POSICOES;

export interface DadosMensagem {
  destinatario: string;
  nome: string;
  cidade: string;
  proposta: string;
  posicao: Posicao;
  motivo: string;
}

/** Tira pontuação final e minúscula inicial do motivo para encaixá-lo depois de “porque”. */
function ajustarMotivo(texto: string): string {
  const t = texto.trim().replace(/^porque\s+/i, "");
  const frase = t.charAt(0).toLowerCase() + t.slice(1);
  return /[.!?…]$/.test(frase) ? frase : `${frase}.`;
}

/** Monta assunto e texto de uma mensagem curta, objetiva e educada a um parlamentar. */
export function montarMensagem(d: DadosMensagem): { assunto: string; corpo: string } {
  const modelo: ModeloPedido = POSICOES[d.posicao];
  const proposta = d.proposta.trim() || "[sigla, número e ano da proposta]";
  const nome = d.nome.trim() || "[seu nome]";
  const corpo = [
    `${d.destinatario.trim() ? `Prezado(a) ${d.destinatario.trim()}` : "Prezado(a) parlamentar"},`,
    "",
    `Meu nome é ${nome} e sou eleitor(a) em ${d.cidade.trim() || "[sua cidade e estado]"}.`,
    modelo.pedido(proposta),
    ...(d.motivo.trim() ? ["", modelo.motivo(ajustarMotivo(d.motivo))] : []),
    "",
    modelo.fechamento,
    "",
    "Atenciosamente,",
    nome,
  ].join("\n");
  return { assunto: modelo.assunto(proposta), corpo };
}
