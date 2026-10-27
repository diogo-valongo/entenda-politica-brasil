"""Emendas parlamentares ao Orçamento, do arquivo completo do Portal da Transparência.

O arquivo (um zip com CSVs) traz uma linha por emenda e localidade, com o nome do
autor como aparece no Orçamento ("TABATA AMARAL"), a área (função), onde o dinheiro
é aplicado e os valores empenhado, liquidado e pago. Não precisa da chave da API.
Emendas de bancada, de comissão e de relator têm como autor o colegiado, não uma pessoa.
"""

from __future__ import annotations

import csv
import io
import zipfile
from dataclasses import dataclass
from pathlib import Path

from epb.bruto import RegistroBruto, guardar
from epb.http import Cliente

URL = "https://portaldatransparencia.gov.br/download-de-dados/emendas-parlamentares/UNICO"
ARQUIVO = "EmendasParlamentares.csv"
URL_DETALHE = "https://portaldatransparencia.gov.br/emendas/detalhe?codigoEmenda={codigo}"


@dataclass(frozen=True)
class Emenda:
    codigo: str | None
    ano: int
    tipo: str
    autor: str
    numero: str | None
    localidade: str
    funcao: str
    empenhado: float
    liquidado: float
    pago: float

    @property
    def url(self) -> str | None:
        return URL_DETALHE.format(codigo=self.codigo) if self.codigo else None


def _valor(texto: str | None) -> float:
    texto = (texto or "").strip()
    return float(texto.replace(".", "").replace(",", ".")) if texto else 0.0


def _ou_none(texto: str | None) -> str | None:
    texto = (texto or "").strip()
    return None if texto in ("", "S/I", "Sem informação") else texto


def ler(conteudo_zip: bytes) -> list[Emenda]:
    with zipfile.ZipFile(io.BytesIO(conteudo_zip)) as z:
        texto = z.read(ARQUIVO).decode("latin-1")
    emendas = []
    for linha in csv.DictReader(io.StringIO(texto), delimiter=";"):
        autor = _ou_none(linha.get("Nome do Autor da Emenda"))
        if not autor:
            continue  # emendas antigas sem autor identificado
        emendas.append(
            Emenda(
                codigo=_ou_none(linha.get("Código da Emenda")),
                ano=int(linha["Ano da Emenda"]),
                tipo=(linha.get("Tipo de Emenda") or "").strip(),
                autor=autor,
                numero=_ou_none(linha.get("Número da emenda")),
                localidade=(linha.get("Localidade de aplicação do recurso") or "").strip(),
                funcao=(linha.get("Nome Função") or "").strip(),
                empenhado=_valor(linha.get("Valor Empenhado")),
                liquidado=_valor(linha.get("Valor Liquidado")),
                pago=_valor(linha.get("Valor Pago")),
            )
        )
    return emendas


def coletar(
    cliente: Cliente, pasta_bruto: Path | None = None
) -> tuple[list[Emenda], list[RegistroBruto]]:
    # O link redireciona para o servidor de arquivos da CGU.
    r = cliente._http.get(URL, follow_redirects=True, timeout=300)
    r.raise_for_status()
    brutos = []
    if pasta_bruto:
        brutos.append(guardar(pasta_bruto, "portal", str(r.url), r.content, extensao="zip"))
    return ler(r.content), brutos
