import type { Parlamentar } from "./tipos";

/**
 * Subsídio mensal bruto de deputados federais e senadores, igual nas duas Casas
 * (Constituição, art. 49, VII), em vigor desde 1/2/2025.
 */
export const SUBSIDIO = {
  valor: 46366.19,
  vigenteDesde: "2025-02-01",
  fonte: "https://exame.com/brasil/quanto-ganha-um-deputado-federal-em-2026/",
  rotuloFonte: "Exame, valores de 2026 (confirmar no portal de transparência de cada Casa)",
};

export function urlApi(p: Parlamentar): string {
  return p.fonte === "camara"
    ? `https://dadosabertos.camara.leg.br/api/v2/deputados/${p.id_externo}`
    : `https://legis.senado.leg.br/dadosabertos/senador/${p.id_externo}`;
}

export function urlPerfilOficial(p: Parlamentar): string {
  return p.fonte === "camara"
    ? `https://www.camara.leg.br/deputados/${p.id_externo}`
    : `https://www25.senado.leg.br/web/senadores/senador/-/perfil/${p.id_externo}`;
}

const real = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dataLonga = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "UTC" });
const dataHora = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

export const formatarReal = (v: number) => real.format(v);
export const formatarData = (iso: string) => dataLonga.format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
export const formatarDataHora = (iso: string) => dataHora.format(new Date(iso));
