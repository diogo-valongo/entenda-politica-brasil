"""Estrutura do Poder Executivo federal no SIORG, o cadastro oficial de órgãos.

O SIORG traz a Presidência, os ministérios e os demais órgãos ligados a ela, mas
não diz quem ocupa cada cargo; os titulares vêm de outra fonte.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass
from pathlib import Path

from epb.bruto import RegistroBruto, guardar
from epb.http import Cliente

URL = (
    "https://estruturaorganizacional.dados.gov.br/doc/estrutura-organizacional/resumida"
    "?codigoPoder=1&codigoEsfera=1"
)
URL_UNIDADE = "https://estruturaorganizacional.dados.gov.br/id/unidade-organizacional/{codigo}"
PRESIDENCIA = "26"


@dataclass(frozen=True)
class Orgao:
    codigo: str
    sigla: str
    nome: str
    tipo: str  # presidencia | ministerio | orgao_presidencia
    url: str

    def como_dict(self) -> dict:
        return asdict(self)


def _codigo(uri: str | None) -> str:
    return (uri or "").rstrip("/").rsplit("/", 1)[-1]


def normalizar(unidades: list[dict]) -> list[Orgao]:
    """Presidência e os órgãos diretamente abaixo dela (ministérios e afins)."""
    orgaos = []
    for u in unidades:
        if _codigo(u.get("codigoTipoUnidade")) != "orgao":
            continue
        codigo = _codigo(u.get("codigoUnidade"))
        if codigo == PRESIDENCIA:
            tipo = "presidencia"
        elif _codigo(u.get("codigoUnidadePai")) == PRESIDENCIA:
            nome = u.get("nome") or ""
            tipo = "ministerio" if nome.startswith("Ministério") else "orgao_presidencia"
        else:
            continue
        orgaos.append(
            Orgao(
                codigo=codigo,
                sigla=(u.get("sigla") or "").strip(),
                nome=" ".join((u.get("nome") or "").split()),
                tipo=tipo,
                url=URL_UNIDADE.format(codigo=codigo),
            )
        )
    ordem = {"presidencia": 0, "orgao_presidencia": 1, "ministerio": 2}
    return sorted(orgaos, key=lambda o: (ordem[o.tipo], o.nome))


def verificar(orgaos: list[Orgao]) -> list[str]:
    problemas = []
    if not any(o.tipo == "presidencia" for o in orgaos):
        problemas.append("Presidência da República não encontrada")
    ministerios = sum(o.tipo == "ministerio" for o in orgaos)
    if not 20 <= ministerios <= 45:
        problemas.append(f"{ministerios} ministérios, fora da faixa esperada (20 a 45)")
    return problemas


def coletar(
    cliente: Cliente, pasta_bruto: Path | None = None
) -> tuple[list[Orgao], list[RegistroBruto]]:
    r = cliente.get(URL)
    brutos = [guardar(pasta_bruto, "siorg", str(r.url), r.content)] if pasta_bruto else []
    return normalizar(r.json()["unidades"]), brutos
