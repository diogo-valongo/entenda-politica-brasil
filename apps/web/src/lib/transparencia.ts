/**
 * Os sete motivos da página "Por que a transparência do Estado ainda é limitada", resumidos
 * para o quadro do topo. Cada `id` é a âncora do título da seção no Markdown (veja `ancora`),
 * e um teste confere que as duas listas andam juntas.
 */
export type Trava = "lei" | "dinheiro" | "dados" | "justica" | "influencia";

export const TRAVAS: Record<Trava, string> = {
  lei: "Lei mal aplicada",
  dinheiro: "Dinheiro",
  dados: "Dados",
  justica: "Justiça",
  influencia: "Influência",
};

export interface Motivo {
  id: string;
  titulo: string;
  /** O problema numa frase curta. */
  problema: string;
  trava: Trava;
}

export const MOTIVOS: Motivo[] = [
  {
    id: "sigilo-usado-alem-do-necessario",
    titulo: "Sigilo além do necessário",
    problema: "A regra que protege a intimidade do cidadão é usada para esconder atos de autoridades.",
    trava: "lei",
  },
  {
    id: "a-lgpd-usada-como-escudo",
    titulo: "A LGPD como escudo",
    problema: "A lei de dados pessoais é citada para negar o que é de interesse público.",
    trava: "lei",
  },
  {
    id: "dinheiro-publico-com-caminho-dificil-de-rastrear",
    titulo: "Dinheiro difícil de rastrear",
    problema: "Nem toda emenda diz quem indicou o dinheiro e para onde ele foi.",
    trava: "dinheiro",
  },
  {
    id: "cada-orgao-publica-de-um-jeito",
    titulo: "Cada órgão publica de um jeito",
    problema: "Milhares de portais, cada um num formato, muitos em PDF.",
    trava: "dados",
  },
  {
    id: "dados-que-somem-ou-mudam-de-forma",
    titulo: "Dados que somem ou mudam",
    problema: "Prazos suspensos, divulgação reduzida e sistemas fora do ar.",
    trava: "dados",
  },
  {
    id: "justica-com-pouca-informacao-aberta",
    titulo: "Justiça pouco aberta",
    problema: "Não há como buscar oficialmente todos os processos de uma pessoa.",
    trava: "justica",
  },
  {
    id: "influencia-sem-registro",
    titulo: "Influência sem registro",
    problema: "Não existe lei de lobby: quem se reúne com autoridades não fica registrado.",
    trava: "influencia",
  },
];
