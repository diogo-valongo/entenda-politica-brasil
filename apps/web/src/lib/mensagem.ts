/** Modelo de mensagem a um parlamentar, usado em Aprenda › Seu papel como cidadão. */
export const POSICOES = {
  apoiar: { rotulo: "Votar a favor", pedido: "Peço que vote a favor da proposta" },
  contra: { rotulo: "Votar contra", pedido: "Peço que vote contra a proposta" },
  pautar: { rotulo: "Colocar em votação", pedido: "Peço que trabalhe para colocar em votação a proposta" },
  explicar: { rotulo: "Explicar o voto", pedido: "Peço que explique publicamente sua posição sobre a proposta" },
} as const;

export type Posicao = keyof typeof POSICOES;

export interface DadosMensagem {
  destinatario: string;
  nome: string;
  cidade: string;
  proposta: string;
  posicao: Posicao;
  motivo: string;
}

/** Monta assunto e texto de uma mensagem curta, objetiva e educada a um parlamentar. */
export function montarMensagem(d: DadosMensagem): { assunto: string; corpo: string } {
  const proposta = d.proposta.trim() || "[sigla, número e ano da proposta]";
  const assunto = `${POSICOES[d.posicao].rotulo}: ${proposta}`;
  const corpo = [
    `${d.destinatario.trim() ? `Prezado(a) ${d.destinatario.trim()}` : "Prezado(a) parlamentar"},`,
    "",
    `Meu nome é ${d.nome.trim() || "[seu nome]"} e sou eleitor(a) em ${d.cidade.trim() || "[sua cidade e estado]"}.`,
    `${POSICOES[d.posicao].pedido} ${proposta}.`,
    d.motivo.trim() ? `\nO motivo: ${d.motivo.trim()}` : "",
    "",
    "Gostaria de saber qual será seu voto e agradeço se puder me responder.",
    "",
    "Atenciosamente,",
    d.nome.trim() || "[seu nome]",
  ]
    .filter((l, i, todas) => !(l === "" && todas[i - 1] === ""))
    .join("\n");
  return { assunto, corpo };
}
