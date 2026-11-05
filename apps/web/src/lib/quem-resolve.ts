/**
 * "Quem resolve?": problemas do dia a dia e a esfera de governo responsável por cada um.
 *
 * Vale como regra geral para todo o país. Em cada cidade pode haver exceções (um serviço
 * municipal concedido a uma empresa, um convênio com o estado), por isso o texto diz "em geral".
 */
export type Esfera = "municipio" | "estado" | "uniao";

export const ESFERAS: Record<Esfera, { nome: string; quem: string }> = {
  municipio: { nome: "Município", quem: "Prefeitura e Câmara Municipal" },
  estado: { nome: "Estado", quem: "Governo do estado e Assembleia Legislativa" },
  uniao: { nome: "União", quem: "Governo federal e Congresso Nacional" },
};

export interface Problema {
  id: string;
  titulo: string;
  esfera: Esfera;
  /** Por onde começar a reclamação. */
  onde: string;
  /** Ressalva quando a regra geral tem exceções comuns. */
  obs?: string;
}

export const PROBLEMAS: Problema[] = [
  {
    id: "buraco",
    titulo: "Buraco na rua ou calçada",
    esfera: "municipio",
    onde: "Central de atendimento da prefeitura (156 em muitas cidades, 1746 no Rio).",
    obs: "Rodovias estaduais e federais que cortam a cidade são do estado ou da União.",
  },
  {
    id: "iluminacao",
    titulo: "Poste apagado",
    esfera: "municipio",
    onde: "Central de atendimento da prefeitura. A iluminação pública é paga pela taxa que vem na conta de luz.",
  },
  {
    id: "lixo",
    titulo: "Lixo não recolhido",
    esfera: "municipio",
    onde: "Central de atendimento ou ouvidoria da prefeitura.",
  },
  {
    id: "creche",
    titulo: "Vaga em creche",
    esfera: "municipio",
    onde: "Secretaria Municipal de Educação. Se faltar vaga, a Defensoria Pública e o Conselho Tutelar podem ajudar.",
  },
  {
    id: "posto",
    titulo: "Posto de saúde",
    esfera: "municipio",
    onde: "Ouvidoria da Secretaria Municipal de Saúde ou o Conselho Municipal de Saúde.",
    obs: "Hospitais podem ser municipais, estaduais ou federais: veja quem administra a unidade.",
  },
  {
    id: "onibus",
    titulo: "Ônibus dentro da cidade",
    esfera: "municipio",
    onde: "Órgão municipal de transporte ou ouvidoria da prefeitura.",
  },
  {
    id: "obra",
    titulo: "Obra irregular ou construção no bairro",
    esfera: "municipio",
    onde: "Fiscalização de obras da prefeitura. Para o que pode ser construído na área, consulte o plano diretor.",
  },
  {
    id: "agua",
    titulo: "Falta de água ou esgoto",
    esfera: "municipio",
    onde: "Primeiro a empresa que presta o serviço, depois a agência reguladora e a ouvidoria da prefeitura.",
    obs: "O serviço é responsabilidade do município, mas muitas vezes é prestado por empresa estadual ou privada.",
  },
  {
    id: "policia",
    titulo: "Segurança e policiamento",
    esfera: "estado",
    onde: "Polícia Militar (190) para emergências; ouvidoria da polícia ou da Secretaria de Segurança para reclamações.",
  },
  {
    id: "ensino-medio",
    titulo: "Escola de ensino médio",
    esfera: "estado",
    onde: "Secretaria Estadual de Educação ou ouvidoria do estado.",
  },
  {
    id: "intermunicipal",
    titulo: "Ônibus entre cidades, trem ou metrô",
    esfera: "estado",
    onde: "Agência ou secretaria estadual de transportes.",
  },
  {
    id: "inss",
    titulo: "Aposentadoria ou benefício do INSS",
    esfera: "uniao",
    onde: "Meu INSS (telefone 135) e, para reclamações, o Fala.BR.",
  },
  {
    id: "universidade",
    titulo: "Universidade ou hospital federal",
    esfera: "uniao",
    onde: "Ouvidoria da instituição ou o Fala.BR.",
  },
];
