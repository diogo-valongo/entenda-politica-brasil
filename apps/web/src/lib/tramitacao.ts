/**
 * Caminho de cada tipo de proposição, para o diagrama de Aprenda › O caminho de uma lei.
 *
 * As regras vêm da Constituição (arts. 60 a 69 e 166) e dos regimentos da Câmara e do Senado.
 * "origem" e "revisora" são resolvidas pela Casa onde a proposta começa, que o leitor escolhe.
 */
import type { ClasseEntidade } from "@/lib/entidades";

export type Casa = "camara" | "senado";
export type Onde = "autor" | "origem" | "revisora" | "camara" | "senado" | "congresso" | "executivo";

/** Texto que muda conforme a Casa em que a etapa acontece. */
export type PorCasa = string | Record<Casa, string>;

export interface Saida {
  quando: string;
  destino: string;
  /** A proposta para aqui (arquivada, rejeitada, perde a validade). */
  fim?: boolean;
}

export interface Etapa {
  id: string;
  titulo: string;
  onde: Onde;
  resumo: PorCasa;
  detalhes: string[];
  votos?: PorCasa;
  prazo?: string;
  /** Etapa que só acontece em alguns casos, como a análise do veto. */
  condicao?: string;
  saidas?: Saida[];
}

export interface Fluxo {
  sigla: string;
  nome: string;
  resumo: string;
  /** Se a proposta pode começar no Senado, o leitor escolhe a Casa de origem. */
  escolheOrigem: boolean;
  etapas: Etapa[];
  resultado: string;
}

const NOME_CASA: Record<Casa, string> = { camara: "Câmara", senado: "Senado" };

export function casaDaEtapa(onde: Onde, origem: Casa): Exclude<Onde, "origem" | "revisora"> {
  if (onde === "origem") return origem;
  if (onde === "revisora") return origem === "camara" ? "senado" : "camara";
  return onde;
}

export function nomeOnde(onde: Onde, origem: Casa): string {
  const casa = casaDaEtapa(onde, origem);
  if (casa === "camara" || casa === "senado") return NOME_CASA[casa];
  return { autor: "Autor", congresso: "Congresso", executivo: "Presidente" }[casa];
}

export function classeOnde(onde: Onde, origem: Casa): ClasseEntidade | undefined {
  const casa = casaDaEtapa(onde, origem);
  if (casa === "autor") return undefined;
  return casa === "congresso" ? "legislativo" : casa;
}

export function textoPorCasa(texto: PorCasa | undefined, onde: Onde, origem: Casa): string | undefined {
  if (texto === undefined || typeof texto === "string") return texto;
  const casa = casaDaEtapa(onde, origem);
  return casa === "camara" || casa === "senado" ? texto[casa] : texto.camara;
}

const ARQUIVADO: Saida = { quando: "Rejeitado", destino: "Arquivado", fim: true };

const apresentacaoLei: Etapa = {
  id: "apresentacao",
  titulo: "Apresentação",
  onde: "autor",
  resumo: "Alguém com direito de propor apresenta o texto.",
  detalhes: [
    "Podem propor: deputados, senadores, comissões, o presidente da República, o STF e os tribunais superiores (sobre temas do Judiciário), o procurador-geral da República e os cidadãos.",
    "A iniciativa popular exige a assinatura de 1% dos eleitores do país, distribuídos em pelo menos cinco estados, com no mínimo 0,3% dos eleitores de cada um.",
    "Projetos de senadores começam no Senado. Todos os outros, inclusive os do presidente e os de cidadãos, começam na Câmara.",
  ],
};

const sancao: Etapa = {
  id: "sancao",
  titulo: "Sanção ou veto",
  onde: "executivo",
  resumo: "O presidente aprova (sanciona) ou rejeita (veta) o texto, no todo ou em parte.",
  prazo: "15 dias úteis",
  detalhes: [
    "O veto precisa ter um motivo: o texto seria inconstitucional ou contrário ao interesse público.",
    "O veto parcial só pode tirar um artigo, parágrafo, inciso ou alínea inteiros, nunca palavras soltas.",
  ],
  saidas: [
    { quando: "Presidente não responde no prazo", destino: "Sanção automática" },
    { quando: "Veto total ou parcial", destino: "Análise do veto" },
  ],
};

const analiseVeto: Etapa = {
  id: "veto",
  titulo: "Análise do veto",
  onde: "congresso",
  condicao: "só se houver veto",
  resumo: "Deputados e senadores, em sessão conjunta, mantêm ou derrubam o veto.",
  votos: "Maioria absoluta para derrubar: 257 deputados e 41 senadores",
  prazo: "30 dias",
  detalhes: [
    "Passados 30 dias sem decisão, o veto tranca a pauta da sessão conjunta até ser votado.",
    "Se o veto cair, a parte vetada vira lei e é promulgada.",
  ],
  saidas: [{ quando: "Veto mantido", destino: "A parte vetada não vira lei", fim: true }],
};

const publicacao: Etapa = {
  id: "publicacao",
  titulo: "Promulgação e publicação",
  onde: "executivo",
  resumo: "A lei é promulgada e publicada no Diário Oficial da União.",
  detalhes: [
    "A lei passa a valer na data que ela mesma definir. Se não disser nada, vale 45 dias depois da publicação.",
    "Se o presidente não promulgar em 48 horas, o presidente do Senado o faz.",
  ],
};

function fluxoDeLei(opcoes: { complementar: boolean }): Etapa[] {
  const votos: PorCasa = opcoes.complementar
    ? { camara: "Maioria absoluta: 257 deputados", senado: "Maioria absoluta: 41 senadores" }
    : "Maioria dos presentes, com pelo menos metade da Casa na sessão";
  return [
    apresentacaoLei,
    {
      id: "comissoes",
      titulo: "Comissões",
      onde: "origem",
      resumo: "Relatores dão parecer. A Comissão de Constituição e Justiça confere se o texto respeita a Constituição.",
      detalhes: opcoes.complementar
        ? [
            "Cada comissão temática escolhe um relator, que pode aprovar, rejeitar ou mudar o texto.",
            "Projeto de lei complementar sempre vai ao plenário: as comissões não dão a palavra final.",
          ]
        : [
            "Cada comissão temática escolhe um relator, que pode aprovar, rejeitar ou mudar o texto.",
            "Muitos projetos são decididos só nas comissões (poder conclusivo ou terminativo) e nem passam pelo plenário. Um décimo da Casa pode recorrer para levar a votação ao plenário.",
            "Em regime de urgência, o projeto pula etapas e vai mais rápido ao plenário.",
          ],
      saidas: opcoes.complementar
        ? undefined
        : [
            { quando: "Comissões rejeitam", destino: "Arquivado, salvo recurso", fim: true },
            { quando: "Comissão aprova com a palavra final", destino: "Pula o plenário e vai à outra Casa" },
          ],
    },
    {
      id: "plenario",
      titulo: "Plenário",
      onde: "origem",
      resumo: "Todos os parlamentares da Casa votam o texto.",
      votos,
      detalhes: [
        "Nas votações nominais, o voto de cada parlamentar fica registrado. É delas que o site tira quem apoia e quem se opõe.",
        "Um projeto rejeitado só pode voltar no mesmo ano com a assinatura da maioria absoluta de uma das Casas.",
      ],
      saidas: [ARQUIVADO],
    },
    {
      id: "revisora",
      titulo: "Casa revisora",
      onde: "revisora",
      resumo: "A outra Casa repete o caminho: comissões e, se for o caso, plenário.",
      votos,
      detalhes: [
        "A Casa revisora pode aprovar, rejeitar ou mudar o texto.",
        "Se mudar, o projeto volta para a Casa de origem, que só pode aceitar ou recusar as mudanças. Ela não escreve um texto novo.",
      ],
      saidas: [ARQUIVADO, { quando: "Texto alterado", destino: "Volta à Casa de origem, que decide sobre as mudanças" }],
    },
    sancao,
    analiseVeto,
    publicacao,
  ];
}

export const FLUXOS: Fluxo[] = [
  {
    sigla: "PL",
    nome: "Projeto de lei",
    resumo: "O tipo mais comum. Cria ou muda leis ordinárias, como o Código Penal ou as regras do SUS.",
    escolheOrigem: true,
    etapas: fluxoDeLei({ complementar: false }),
    resultado: "Lei ordinária",
  },
  {
    sigla: "PLP",
    nome: "Projeto de lei complementar",
    resumo:
      "Para temas que a Constituição manda regular por lei complementar, como impostos e regras fiscais. O caminho é o do PL, mas precisa de mais votos.",
    escolheOrigem: true,
    etapas: fluxoDeLei({ complementar: true }),
    resultado: "Lei complementar",
  },
  {
    sigla: "PEC",
    nome: "Proposta de emenda à Constituição",
    resumo: "Muda o texto da Constituição. É o caminho mais difícil: dois turnos em cada Casa e três quintos dos votos.",
    escolheOrigem: true,
    etapas: [
      {
        id: "apresentacao",
        titulo: "Apresentação",
        onde: "autor",
        resumo: "Só alguns podem propor uma PEC. Cidadãos não podem.",
        detalhes: [
          "Podem propor: um terço dos deputados (171) ou dos senadores (27), o presidente da República ou mais da metade das assembleias legislativas.",
          "Propostas de senadores começam no Senado. As de deputados e do presidente começam na Câmara.",
          "A Constituição não pode ser emendada durante intervenção federal, estado de defesa ou estado de sítio.",
        ],
      },
      {
        id: "ccj",
        titulo: "Admissibilidade na CCJ",
        onde: "origem",
        resumo: "A Comissão de Constituição e Justiça decide se a proposta pode tramitar.",
        detalhes: [
          "Nenhuma PEC pode abolir as cláusulas pétreas (art. 60, § 4º): a federação, o voto direto, secreto, universal e periódico, a separação dos poderes e os direitos e garantias individuais.",
        ],
        saidas: [{ quando: "Considerada inadmissível", destino: "Arquivada", fim: true }],
      },
      {
        id: "comissao",
        titulo: "Análise do conteúdo",
        onde: "origem",
        resumo: {
          camara: "Uma comissão especial, criada só para a PEC, discute e pode mudar o texto.",
          senado: "A própria CCJ discute o conteúdo e pode mudar o texto.",
        },
        detalhes: [
          "Na Câmara, a comissão especial tem até 40 sessões para votar o parecer. No Senado, não existe comissão especial para PEC.",
        ],
      },
      {
        id: "turno1",
        titulo: "Plenário, 1º turno",
        onde: "origem",
        resumo: "Primeira votação no plenário da Casa.",
        votos: { camara: "Três quintos: 308 deputados", senado: "Três quintos: 49 senadores" },
        detalhes: [
          "Os votos são contados sobre o total da Casa, não sobre os presentes. Faltar tem o mesmo efeito que votar contra.",
        ],
        saidas: [{ quando: "Rejeitada", destino: "Arquivada; só pode voltar no ano seguinte", fim: true }],
      },
      {
        id: "turno2",
        titulo: "Plenário, 2º turno",
        onde: "origem",
        resumo: "O texto é votado de novo, depois de um intervalo.",
        votos: { camara: "Três quintos: 308 deputados", senado: "Três quintos: 49 senadores" },
        detalhes: ["A Câmara exige cinco sessões entre os turnos, e o Senado, cinco dias úteis. Os dois prazos podem ser dispensados."],
        saidas: [{ quando: "Rejeitada", destino: "Arquivada", fim: true }],
      },
      {
        id: "revisora",
        titulo: "Outra Casa, dois turnos",
        onde: "revisora",
        resumo: "A outra Casa repete tudo: CCJ, análise do conteúdo e dois turnos no plenário.",
        votos: { camara: "Três quintos: 308 deputados", senado: "Três quintos: 49 senadores" },
        detalhes: [
          "Para virar emenda, o mesmo texto precisa ser aprovado pelas duas Casas.",
          "Quando uma Casa muda só uma parte, o trecho que as duas aprovaram igual pode ser promulgado logo. O resto volta à outra Casa, às vezes como uma \"PEC paralela\". Isso se chama fatiamento.",
        ],
        saidas: [
          { quando: "Rejeitada", destino: "Arquivada", fim: true },
          { quando: "Texto alterado", destino: "Volta à Casa de origem" },
        ],
      },
      {
        id: "promulgacao",
        titulo: "Promulgação pelas Mesas",
        onde: "congresso",
        resumo: "Não há sanção nem veto. As Mesas da Câmara e do Senado promulgam a emenda.",
        detalhes: ["A emenda ganha um número (por exemplo, Emenda Constitucional 111) e passa a fazer parte da Constituição."],
      },
    ],
    resultado: "Emenda constitucional",
  },
  {
    sigla: "MPV",
    nome: "Medida provisória",
    resumo: "Editada pelo presidente, vale como lei na hora. O Congresso tem até 120 dias para transformá-la em lei de vez.",
    escolheOrigem: false,
    etapas: [
      {
        id: "edicao",
        titulo: "Edição pelo presidente",
        onde: "executivo",
        resumo: "Vale como lei desde a publicação no Diário Oficial.",
        prazo: "60 dias, prorrogáveis por mais 60",
        detalhes: [
          "Só pode ser usada em caso de relevância e urgência.",
          "Alguns temas não podem ser tratados por medida provisória, como direito penal, eleições e partidos, e o que a Constituição reserva a lei complementar.",
          "O prazo não corre durante o recesso do Congresso.",
        ],
      },
      {
        id: "comissao-mista",
        titulo: "Comissão mista",
        onde: "congresso",
        resumo: "Deputados e senadores, juntos, dão um parecer. Podem mudar o texto.",
        detalhes: ["A comissão também avalia se a medida cumpre os requisitos de relevância e urgência."],
      },
      {
        id: "camara",
        titulo: "Plenário da Câmara",
        onde: "camara",
        resumo: "A votação sempre começa pela Câmara.",
        votos: "Maioria dos presentes",
        prazo: "Tranca a pauta depois de 45 dias",
        detalhes: [
          "Depois de 45 dias da publicação, a MP tranca a pauta da Casa em que estiver: as outras votações ficam paradas até ela ser votada.",
        ],
        saidas: [
          { quando: "Rejeitada", destino: "Perde a validade", fim: true },
          { quando: "Prazo de 120 dias acaba", destino: "Perde a validade (caduca)", fim: true },
        ],
      },
      {
        id: "senado",
        titulo: "Plenário do Senado",
        onde: "senado",
        resumo: "O Senado vota o texto que veio da Câmara.",
        votos: "Maioria dos presentes",
        detalhes: [
          "Uma MP rejeitada ou que perdeu a validade não pode ser editada de novo no mesmo ano.",
          "O Congresso tem 60 dias para regular, por decreto legislativo, o que aconteceu enquanto ela valeu.",
        ],
        saidas: [
          { quando: "Rejeitada", destino: "Perde a validade", fim: true },
          { quando: "Senado muda o texto", destino: "Volta à Câmara" },
        ],
      },
      {
        id: "conversao",
        titulo: "Conversão em lei",
        onde: "executivo",
        resumo: "Se o Congresso mudou o texto, ele vira um projeto de lei de conversão (PLV) e vai à sanção ou veto.",
        detalhes: ["Se o texto foi aprovado sem mudanças, o presidente do Congresso promulga a lei, sem passar pela sanção."],
        saidas: [{ quando: "Aprovada sem mudanças", destino: "Promulgada pelo presidente do Congresso" }],
      },
    ],
    resultado: "Lei ordinária (de conversão)",
  },
  {
    sigla: "PLN",
    nome: "Projeto de lei do Congresso Nacional",
    resumo: "Leis do orçamento: o plano plurianual (PPA), as diretrizes (LDO), o orçamento anual (LOA) e os créditos extras.",
    escolheOrigem: false,
    etapas: [
      {
        id: "envio",
        titulo: "Envio pelo presidente",
        onde: "executivo",
        resumo: "Só o Executivo pode propor as leis do orçamento.",
        prazo: "LOA até 31 de agosto",
        detalhes: ["O projeto do orçamento anual de um ano é enviado em agosto do ano anterior e deve ser votado até o fim do ano."],
      },
      {
        id: "cmo",
        titulo: "Comissão Mista de Orçamento",
        onde: "congresso",
        resumo: "Deputados e senadores analisam o projeto e apresentam emendas.",
        detalhes: [
          "É aqui que entram as emendas parlamentares: individuais, de bancada e de comissão. Elas mandam dinheiro para obras e serviços escolhidos pelos parlamentares.",
        ],
      },
      {
        id: "sessao-conjunta",
        titulo: "Sessão conjunta",
        onde: "congresso",
        resumo: "Câmara e Senado votam juntos, na mesma sessão, mas os votos de cada Casa são contados separadamente.",
        votos: "Maioria dos presentes em cada Casa",
        detalhes: ["Se o orçamento não for aprovado até o fim do ano, o governo só pode gastar uma fração do previsto, conforme a LDO."],
      },
      sancao,
      analiseVeto,
      publicacao,
    ],
    resultado: "Lei orçamentária",
  },
];
