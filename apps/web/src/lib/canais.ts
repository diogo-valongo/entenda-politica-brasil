import type { ClasseEntidade } from "@/lib/entidades";

/**
 * Canais oficiais para o cidadão falar com cada órgão federal, usados na página
 * "Seu papel como cidadão". Cada canal diz para que serve, como funciona e onde fica.
 *
 * Os endereços e telefones são os divulgados pelos próprios órgãos; mudam de tempos em
 * tempos, por isso cada órgão tem a data em que foi conferido.
 */

/** O que a pessoa quer fazer. É o filtro no topo da lista. */
export type Objetivo = "opinar" | "informacao" | "denunciar" | "reclamar" | "propor";

export const OBJETIVOS: Record<Objetivo, { rotulo: string; descricao: string }> = {
  opinar: { rotulo: "Opinar sobre um projeto", descricao: "Dizer se concorda com uma proposta em discussão" },
  informacao: { rotulo: "Pedir uma informação", descricao: "Gastos, contratos, documentos, dados públicos" },
  denunciar: { rotulo: "Denunciar uma irregularidade", descricao: "Desvio de dinheiro, abuso, crime eleitoral" },
  reclamar: { rotulo: "Reclamar de um serviço", descricao: "Atendimento ruim, demora, serviço que não funciona" },
  propor: { rotulo: "Propor uma lei", descricao: "Sugerir um projeto novo" },
};

export const ORDEM_OBJETIVOS = Object.keys(OBJETIVOS) as Objetivo[];

/** Como o canal funciona na prática. */
export type Formato = "online" | "telefone" | "aplicativo" | "gabinete";

export const FORMATOS: Record<Formato, string> = {
  online: "Pela internet",
  telefone: "Por telefone",
  aplicativo: "Aplicativo",
  gabinete: "Direto com o político",
};

export interface Canal {
  nome: string;
  formato: Formato;
  /** Uma frase: para que serve. */
  serve: string;
  /** Detalhes práticos: prazo, quem pode usar, o que acontece depois. */
  como: string;
  objetivos: Objetivo[];
  /** Endereço oficial. Interno quando começa com "/". */
  url?: string;
  /** Texto do link, quando o endereço sozinho não diz onde clicar. */
  rotuloUrl?: string;
  /** Telefone para ligar, já com o formato de exibição. */
  telefone?: string;
  /** Exige conta gov.br para participar. */
  govbr?: boolean;
}

export interface Orgao {
  id: string;
  nome: string;
  /** Quando procurar este órgão, numa frase. */
  quando: string;
  classe: ClasseEntidade;
  canais: Canal[];
}

export const ORGAOS: Orgao[] = [
  {
    id: "camara",
    nome: "Câmara dos Deputados",
    quando: "Para opinar sobre projetos que estão na Câmara e cobrar os deputados do seu estado.",
    classe: "camara",
    canais: [
      {
        nome: "Enquete do projeto",
        formato: "online",
        serve: "Dizer se você concorda, discorda ou concorda em parte com uma proposta em tramitação.",
        como: "Toda proposta em tramitação tem uma enquete, que fica aberta enquanto ela tramita. O resultado não é pesquisa científica, mas é público e aparece ao lado do projeto.",
        objetivos: ["opinar"],
        url: "https://www.camara.leg.br/enquetes",
        rotuloUrl: "Buscar a enquete pelo número",
      },
      {
        nome: "Disque-Câmara",
        formato: "telefone",
        serve: "Registrar sua opinião sobre um projeto, reclamar ou tirar dúvidas, sem internet.",
        como: "Ligação gratuita, das 8h às 20h. Também atende por WhatsApp no (61) 3216-0000, das 8h às 19h.",
        objetivos: ["opinar", "reclamar", "informacao"],
        telefone: "0800 0 619 619",
      },
      {
        nome: "Fale Conosco",
        formato: "online",
        serve: "Mandar perguntas, reclamações e pedidos de informação à Câmara como instituição.",
        como: "Formulário no site. Gera um número para você acompanhar a resposta.",
        objetivos: ["informacao", "reclamar"],
        url: "https://www.camara.leg.br/faleconosco",
      },
      {
        nome: "Gabinete do deputado",
        formato: "gabinete",
        serve: "Cobrar um voto ou uma posição de um deputado específico.",
        como: "Pesa mais quando vem de eleitor do estado dele, cita o número da proposta e chega antes da votação. O perfil de cada deputado aqui no site tem o e-mail oficial e um modelo de mensagem.",
        objetivos: ["opinar"],
        url: "/mapa/camara/",
        rotuloUrl: "Encontrar o deputado no mapa",
      },
      {
        nome: "Sugira um projeto (Comissão de Legislação Participativa)",
        formato: "online",
        serve: "Transformar uma sugestão da sociedade civil em projeto de lei.",
        como: "Só para entidades cadastradas, como associações, sindicatos e ONGs, não para pessoas sozinhas. Se a comissão aprovar a sugestão, ela passa a tramitar como projeto da própria comissão.",
        objetivos: ["propor"],
        url: "https://www2.camara.leg.br/atividade-legislativa/participe/sugira-um-projeto",
        rotuloUrl: "Como a entidade envia",
      },
    ],
  },
  {
    id: "senado",
    nome: "Senado Federal",
    quando: "Para opinar sobre projetos que estão no Senado, participar de audiências e propor ideias de lei.",
    classe: "senado",
    canais: [
      {
        nome: "Consulta pública (e-Cidadania)",
        formato: "online",
        serve: "Votar sim ou não em projetos, PECs e medidas provisórias que estão no Senado.",
        como: "O resultado é público e entregue aos senadores. Algumas consultas passam de um milhão de votos.",
        objetivos: ["opinar"],
        url: "https://www12.senado.leg.br/ecidadania",
        rotuloUrl: "Abrir o e-Cidadania",
        govbr: true,
      },
      {
        nome: "Evento interativo (e-Cidadania)",
        formato: "online",
        serve: "Mandar perguntas ao vivo em audiências públicas e sabatinas.",
        como: "Cada evento tem página com transmissão e espaço para perguntas. As que são lidas na sessão ficam marcadas no vídeo.",
        objetivos: ["opinar"],
        url: "https://www12.senado.leg.br/ecidadania",
        rotuloUrl: "Ver os eventos abertos",
        govbr: true,
      },
      {
        nome: "Ideia Legislativa (e-Cidadania)",
        formato: "online",
        serve: "Propor uma lei nova ou a mudança de uma lei, como pessoa física.",
        como: "Com 20 mil apoios em quatro meses, a ideia vai para a Comissão de Direitos Humanos e Legislação Participativa, que decide se ela vira projeto.",
        objetivos: ["propor"],
        url: "https://www12.senado.leg.br/ecidadania",
        rotuloUrl: "Propor ou apoiar uma ideia",
        govbr: true,
      },
      {
        nome: "Alô Senado e Ouvidoria",
        formato: "telefone",
        serve: "Opinar sobre projetos, reclamar, sugerir e pedir informações ao Senado.",
        como: "Ligação gratuita. A Ouvidoria também recebe pelo formulário no site.",
        objetivos: ["opinar", "reclamar", "informacao"],
        telefone: "0800 061 2211",
        url: "https://www12.senado.leg.br/institucional/ouvidoria",
        rotuloUrl: "Formulário da Ouvidoria",
      },
      {
        nome: "Gabinete do senador",
        formato: "gabinete",
        serve: "Cobrar um voto ou uma posição de um dos três senadores do seu estado.",
        como: "Funciona melhor perto da votação, com o número da proposta. E-mail oficial e modelo de mensagem no perfil de cada senador aqui no site.",
        objetivos: ["opinar"],
        url: "/mapa/senado/",
        rotuloUrl: "Encontrar o senador no mapa",
      },
    ],
  },
  {
    id: "governo",
    nome: "Governo federal",
    quando: "Para pedir informação, reclamar ou denunciar qualquer ministério, autarquia ou serviço federal.",
    classe: "executivo",
    canais: [
      {
        nome: "Fala.BR",
        formato: "online",
        serve: "Pedir qualquer informação pública e fazer reclamações, sugestões e denúncias a qualquer órgão federal.",
        como: "Pela Lei de Acesso à Informação, o órgão tem 20 dias para responder, prorrogáveis por mais 10, e você não precisa dizer por que quer a informação. Se a resposta for negada ou não vier, dá para recorrer pelo próprio Fala.BR. Denúncias contra servidores federais vão para a CGU por aqui.",
        objetivos: ["informacao", "reclamar", "denunciar"],
        url: "https://falabr.cgu.gov.br",
      },
      {
        nome: "Brasil Participativo",
        formato: "online",
        serve: "Opinar em consultas públicas do governo, como o Plano Plurianual e regras novas.",
        como: "Substituiu o antigo Participa + Brasil. As consultas têm prazo, então vale olhar o que está aberto.",
        objetivos: ["opinar"],
        url: "https://brasilparticipativo.presidencia.gov.br",
        rotuloUrl: "Ver as consultas abertas",
        govbr: true,
      },
      {
        nome: "Portal da Transparência",
        formato: "online",
        serve: "Consultar gastos, contratos, salários de servidores e emendas antes de perguntar.",
        como: "Muita informação já está publicada. Se não estiver aqui, peça pelo Fala.BR.",
        objetivos: ["informacao"],
        url: "https://portaldatransparencia.gov.br",
      },
    ],
  },
  {
    id: "controle",
    nome: "Órgãos de controle",
    quando: "Para denunciar mau uso de dinheiro público e crimes cometidos por agentes públicos.",
    classe: "controle",
    canais: [
      {
        nome: "Ouvidoria do TCU",
        formato: "online",
        serve: "Denunciar uso irregular de dinheiro federal: obras superfaturadas, licitações dirigidas, contratos suspeitos.",
        como: "Atende pelo site e por telefone (opção 1, dias úteis, das 10h às 18h). Se o dinheiro for do estado ou do município, o caminho é o Tribunal de Contas do estado.",
        objetivos: ["denunciar"],
        url: "https://portal.tcu.gov.br/ouvidoria/",
        telefone: "0800 644 2300",
      },
      {
        nome: "MPF Serviços",
        formato: "online",
        serve: "Fazer uma representação ao Ministério Público Federal sobre crimes, improbidade ou violação de direitos.",
        como: "O registro é feito pelo portal, com conta gov.br, ou numa Sala de Atendimento ao Cidadão. O telefone nacional encaminha a ligação para a unidade do seu estado.",
        objetivos: ["denunciar"],
        url: "https://www.mpf.mp.br/servicos/carta-de-servicos-ao-cidadao/servicos-ao-cidadao/irregularidade",
        rotuloUrl: "Como registrar no MPF",
        telefone: "0800 000 5640",
        govbr: true,
      },
    ],
  },
  {
    id: "justica",
    nome: "Justiça",
    quando: "Para reclamar de demora ou conduta de juízes e denunciar irregularidades nas eleições.",
    classe: "judiciario",
    canais: [
      {
        nome: "Ouvidoria do CNJ",
        formato: "online",
        serve: "Reclamar de demora excessiva de um processo ou da conduta de um juiz ou tribunal.",
        como: "Não serve para mudar uma decisão da qual você discorda: isso se faz com recurso no próprio processo.",
        objetivos: ["reclamar", "denunciar"],
        url: "https://www.cnj.jus.br/ouvidoria-cnj/",
      },
      {
        nome: "Pardal, da Justiça Eleitoral",
        formato: "aplicativo",
        serve: "Denunciar propaganda irregular, compra de votos e uso da máquina pública durante a campanha.",
        como: "Aplicativo gratuito para Android e iPhone. A identidade de quem denuncia fica em sigilo, e o protocolo permite acompanhar o caso.",
        objetivos: ["denunciar"],
        url: "https://www.tse.jus.br/eleicoes/pardal",
      },
    ],
  },
];

/** Órgãos com os canais que servem ao objetivo escolhido; órgão sem nenhum canal sai da lista. */
export function filtrarCanais(objetivo: Objetivo | null, orgaos: Orgao[] = ORGAOS): Orgao[] {
  if (!objetivo) return orgaos;
  return orgaos
    .map((o) => ({ ...o, canais: o.canais.filter((c) => c.objetivos.includes(objetivo)) }))
    .filter((o) => o.canais.length > 0);
}

/** Link `tel:` só com dígitos, para o celular discar direto. */
export function linkTelefone(telefone: string): string {
  return `tel:${telefone.replace(/\D/g, "")}`;
}
