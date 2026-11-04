// Sem node:fs: também é usado na lista de projetos, que roda no navegador.

/**
 * Temas do site, em linguagem do dia a dia. Os ids são os mesmos de
 * pipelines/src/epb/temas.py, que traduz as classificações oficiais da Câmara e
 * do Senado para eles. "outros" fica para quem ainda não tem classificação.
 */
export const TEMAS = [
  { id: "seguranca", nome: "Segurança e crime" },
  { id: "direitos", nome: "Direitos e cidadania" },
  { id: "impostos", nome: "Impostos e contas públicas" },
  { id: "economia", nome: "Trabalho e economia" },
  { id: "saude", nome: "Saúde" },
  { id: "educacao", nome: "Educação, cultura e esporte" },
  { id: "ambiente", nome: "Meio ambiente, terra e campo" },
  { id: "infraestrutura", nome: "Cidades, transporte e energia" },
  { id: "previdencia", nome: "Previdência e assistência" },
  { id: "governo", nome: "Governo, Justiça e eleições" },
  { id: "outros", nome: "Outros" },
] as const;

export type Tema = (typeof TEMAS)[number]["id"];

export const nomeTema = (id: Tema): string => TEMAS.find((t) => t.id === id)!.nome;
