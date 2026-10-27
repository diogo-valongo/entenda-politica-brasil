"""Cota parlamentar: CEAP da Câmara (arquivo anual em CSV) e CEAPS do Senado (API
administrativa). Cada despesa vira uma linha com o id do parlamentar na API da sua
Casa, para ligar ao perfil.
"""

from __future__ import annotations

import csv
import io
import zipfile
from dataclasses import dataclass
from pathlib import Path

from epb.bruto import RegistroBruto, guardar
from epb.http import Cliente

# O CSV traz ideCadastro, o mesmo id da API de deputados; o JSON anual não traz.
URL_CAMARA = "https://www.camara.leg.br/cotas/Ano-{ano}.csv.zip"
URL_SENADO = "https://adm.senado.gov.br/adm-dadosabertos/api/v1/senadores/despesas_ceaps/{ano}"


@dataclass(frozen=True)
class Despesa:
    casa: str
    id_parlamentar: str
    ano: int
    mes: int
    data: str | None
    tipo: str
    fornecedor: str
    cnpj_cpf: str
    valor: float
    url_documento: str | None


def _valor(texto: str | float | None) -> float:
    if texto is None or texto == "":
        return 0.0
    if isinstance(texto, int | float):
        return float(texto)
    return float(texto.strip().replace(",", "."))


def _tipo(texto: str) -> str:
    """Os tipos vêm em maiúsculas na Câmara e com explicação longa no Senado."""
    texto = " ".join(texto.split()).split(", compreendendo")[0].rstrip(".")
    return texto[:1].upper() + texto[1:].lower() if texto.isupper() else texto


def ler_camara(conteudo_zip: bytes) -> list[Despesa]:
    with zipfile.ZipFile(io.BytesIO(conteudo_zip)) as z:
        texto = z.read(z.namelist()[0]).decode("utf-8-sig")
    despesas = []
    for linha in csv.DictReader(io.StringIO(texto), delimiter=";"):
        ide = (linha.get("ideCadastro") or "").strip()
        if not ide:
            continue  # lideranças e gabinetes sem deputado
        data = (linha.get("datEmissao") or "")[:10] or None
        despesas.append(
            Despesa(
                casa="camara",
                id_parlamentar=ide,
                ano=int(linha["numAno"]),
                mes=int(linha["numMes"]),
                data=data,
                tipo=_tipo(linha.get("txtDescricao") or ""),
                fornecedor=(linha.get("txtFornecedor") or "").strip(),
                cnpj_cpf=(linha.get("txtCNPJCPF") or "").strip(),
                valor=_valor(linha.get("vlrLiquido")),
                url_documento=(linha.get("urlDocumento") or "").strip() or None,
            )
        )
    return despesas


def ler_senado(itens: list[dict]) -> list[Despesa]:
    return [
        Despesa(
            casa="senado",
            id_parlamentar=str(item["codSenador"]),
            ano=int(item["ano"]),
            mes=int(item["mes"]),
            data=item.get("data"),
            tipo=_tipo(item.get("tipoDespesa") or ""),
            fornecedor=(item.get("fornecedor") or "").strip(),
            cnpj_cpf=(item.get("cpfCnpj") or "").strip(),
            valor=_valor(item.get("valorReembolsado")),
            url_documento=None,  # o Senado não publica a imagem da nota por despesa
        )
        for item in itens
    ]


def coletar(
    cliente: Cliente, anos: list[int], pasta_bruto: Path | None = None
) -> tuple[list[Despesa], list[RegistroBruto]]:
    despesas: list[Despesa] = []
    brutos: list[RegistroBruto] = []
    for ano in anos:
        r = cliente.get(URL_CAMARA.format(ano=ano))
        if pasta_bruto:
            brutos.append(guardar(pasta_bruto, "camara", str(r.url), r.content, extensao="zip"))
        despesas += ler_camara(r.content)

        r = cliente.get(URL_SENADO.format(ano=ano))
        if pasta_bruto:
            brutos.append(guardar(pasta_bruto, "senado", str(r.url), r.content))
        despesas += ler_senado(r.json())
    return despesas, brutos
