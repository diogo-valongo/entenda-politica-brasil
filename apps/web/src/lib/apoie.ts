import { readFileSync } from "node:fs";
import path from "node:path";

const ARQUIVO = path.resolve(process.cwd(), "../../content/apoie/apoie.json");

export interface Apoio {
  pix?: { chave: string; nome: string; cidade: string };
  mensal?: { servico: string; url: string };
  custos?: string;
}

/** Lê content/apoie/apoie.json. Campos vazios viram ausentes, e a página some sem chave Pix. */
export function carregarApoio(arquivo = ARQUIVO): Apoio {
  let bruto: { pix?: Record<string, string>; mensal?: Record<string, string>; custos?: string };
  try {
    bruto = JSON.parse(readFileSync(arquivo, "utf8"));
  } catch {
    return {};
  }
  const apoio: Apoio = {};
  const chave = bruto.pix?.chave?.trim();
  if (chave) {
    apoio.pix = { chave, nome: bruto.pix?.nome?.trim() ?? "", cidade: bruto.pix?.cidade?.trim() ?? "" };
  }
  const url = bruto.mensal?.url?.trim();
  if (url && /^https:\/\//.test(url)) {
    apoio.mensal = { servico: bruto.mensal?.servico?.trim() || "apoio mensal", url };
  }
  if (bruto.custos?.trim()) apoio.custos = bruto.custos.trim();
  return apoio;
}

export function apoioAtivo(apoio: Apoio): boolean {
  return Boolean(apoio.pix || apoio.mensal);
}

/** Tira acentos e caracteres fora do padrão do BR Code, que só aceita ASCII simples. */
function limpar(texto: string, max: number): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9 .\-]/g, "")
    .trim()
    .slice(0, max)
    .toUpperCase();
}

function campo(id: string, valor: string): string {
  return id + String(valor.length).padStart(2, "0") + valor;
}

/** CRC16/CCITT-FALSE (polinômio 0x1021, início 0xFFFF), exigido no fim do BR Code. */
export function crc16(texto: string): string {
  let crc = 0xffff;
  for (const byte of Buffer.from(texto, "utf8")) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** Monta o "Pix copia e cola" estático (sem valor fixo), no padrão BR Code do Banco Central. */
export function payloadPix({ chave, nome, cidade }: { chave: string; nome: string; cidade: string }): string {
  const conta = campo("00", "br.gov.bcb.pix") + campo("01", chave);
  const corpo =
    campo("00", "01") +
    campo("26", conta) +
    campo("52", "0000") +
    campo("53", "986") +
    campo("58", "BR") +
    campo("59", limpar(nome, 25) || "N") +
    campo("60", limpar(cidade, 15) || "BRASIL") +
    campo("62", campo("05", "***")) +
    "6304";
  return corpo + crc16(corpo);
}
