"""Coletor da API de Dados Abertos da Câmara dos Deputados (v2).

Documentação: https://dadosabertos.camara.leg.br/swagger/api.html
A API pagina pelo campo "links" (rel="next") e devolve os registros em "dados".
"""

from __future__ import annotations

from collections.abc import Iterator
from datetime import date
from pathlib import Path

from epb.bruto import RegistroBruto, guardar
from epb.http import Cliente
from epb.modelo import Parlamentar

BASE = "https://dadosabertos.camara.leg.br/api/v2"
# A 57ª legislatura começou em 1/2/2023; cada uma dura quatro anos.
LEGISLATURA_REFERENCIA = (57, 2023)


def datas_legislatura(id_legislatura: int) -> tuple[date, date]:
    num_ref, ano_ref = LEGISLATURA_REFERENCIA
    ano = ano_ref + (id_legislatura - num_ref) * 4
    return date(ano, 2, 1), date(ano + 4, 1, 31)


def paginas(
    cliente: Cliente, caminho: str, params: dict, pasta_bruto: Path | None
) -> Iterator[tuple[dict, RegistroBruto | None]]:
    """Percorre todas as páginas de um endpoint, guardando cada resposta bruta."""
    url: str | None = f"{BASE}{caminho}"
    parametros: dict | None = {"itens": 100, **params}
    while url:
        resposta = cliente.get(url, params=parametros)
        registro = (
            guardar(pasta_bruto, "camara", str(resposta.url), resposta.content)
            if pasta_bruto
            else None
        )
        corpo = resposta.json()
        yield corpo, registro
        url = next((lk["href"] for lk in corpo.get("links", []) if lk.get("rel") == "next"), None)
        parametros = None  # o link "next" já traz os parâmetros


def normalizar_deputado(d: dict) -> Parlamentar:
    inicio, fim = datas_legislatura(int(d["idLegislatura"]))
    return Parlamentar(
        fonte="camara",
        id_externo=str(d["id"]),
        nome_publico=d["nome"],
        nome_civil=d.get("nomeCivil"),
        partido=d.get("siglaPartido") or None,
        uf=d["siglaUf"],
        cargo="Deputado Federal",
        inicio_mandato=inicio,
        fim_mandato=fim,
        url_foto=d.get("urlFoto"),
        email=d.get("email"),
        extras={"id_legislatura": int(d["idLegislatura"])},
    )


def coletar_deputados(
    cliente: Cliente, pasta_bruto: Path | None = None
) -> tuple[list[Parlamentar], list[RegistroBruto]]:
    """Deputados em exercício (o padrão do endpoint /deputados)."""
    deputados: list[Parlamentar] = []
    brutos: list[RegistroBruto] = []
    for corpo, registro in paginas(
        cliente, "/deputados", {"ordem": "ASC", "ordenarPor": "nome"}, pasta_bruto
    ):
        deputados.extend(normalizar_deputado(d) for d in corpo["dados"])
        if registro:
            brutos.append(registro)
    return deputados, brutos


def votacoes_recentes(cliente: Cliente, data_inicio: date, data_fim: date) -> list[dict]:
    corpo = cliente.get(
        f"{BASE}/votacoes",
        params={
            "dataInicio": data_inicio.isoformat(),
            "dataFim": data_fim.isoformat(),
            "ordem": "DESC",
            "ordenarPor": "dataHoraRegistro",
            "itens": 200,
        },
    ).json()
    return corpo["dados"]


def votos(cliente: Cliente, id_votacao: str) -> list[dict]:
    return cliente.get(f"{BASE}/votacoes/{id_votacao}/votos").json()["dados"]


def cpfs_deputados(cliente: Cliente, ids: list[str]) -> dict[str, str]:
    """id -> CPF, do detalhe de cada deputado (a lista não traz). Falhas ficam de fora.
    São mais de 500 pedidos: vão em paralelo, poucos de cada vez."""
    from concurrent.futures import ThreadPoolExecutor

    import httpx

    def um(id_: str) -> str | None:
        try:
            dados = cliente.get(f"{BASE}/deputados/{id_}").json()["dados"]
        except (httpx.HTTPError, ValueError, KeyError):
            return None
        cpf = "".join(c for c in (dados.get("cpf") or "") if c.isdigit())
        return cpf if len(cpf) == 11 else None

    with ThreadPoolExecutor(max_workers=8) as pool:
        resultados = list(pool.map(um, ids))
    return {id_: cpf for id_, cpf in zip(ids, resultados, strict=True) if cpf}
