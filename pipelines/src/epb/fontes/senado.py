"""Coletor dos Dados Abertos do Senado Federal.

Documentação: https://legis.senado.leg.br/dadosabertos/docs/
O Senado devolve um objeto em vez de lista quando há um único item, por isso
`como_lista` aparece em todos os acessos.
"""

from __future__ import annotations

from datetime import date
from pathlib import Path

from epb.bruto import RegistroBruto, guardar
from epb.http import Cliente
from epb.modelo import Parlamentar

BASE = "https://legis.senado.leg.br/dadosabertos"


def como_lista(valor) -> list:
    if valor is None:
        return []
    return valor if isinstance(valor, list) else [valor]


def _data(texto: str | None) -> date | None:
    return date.fromisoformat(texto[:10]) if texto else None


def normalizar_senador(p: dict) -> Parlamentar:
    ident = p["IdentificacaoParlamentar"]
    mandato = p.get("Mandato", {})
    # O mandato de senador cobre duas legislaturas (oito anos).
    primeira = mandato.get("PrimeiraLegislaturaDoMandato", {})
    segunda = mandato.get("SegundaLegislaturaDoMandato", {})
    return Parlamentar(
        fonte="senado",
        id_externo=str(ident["CodigoParlamentar"]),
        nome_publico=ident["NomeParlamentar"],
        nome_civil=ident.get("NomeCompletoParlamentar"),
        partido=ident.get("SiglaPartidoParlamentar") or None,
        uf=ident.get("UfParlamentar") or mandato.get("UfParlamentar"),
        cargo="Senador",
        inicio_mandato=_data(primeira.get("DataInicio")),
        fim_mandato=_data(segunda.get("DataFim") or primeira.get("DataFim")),
        url_foto=ident.get("UrlFotoParlamentar"),
        email=ident.get("EmailParlamentar"),
        extras={
            "participacao": mandato.get("DescricaoParticipacao"),
            "codigo_mandato": mandato.get("CodigoMandato"),
        },
    )


def extrair_senadores(corpo: dict) -> list[Parlamentar]:
    lista = corpo["ListaParlamentarEmExercicio"]["Parlamentares"]["Parlamentar"]
    return [normalizar_senador(p) for p in como_lista(lista)]


def coletar_senadores(
    cliente: Cliente, pasta_bruto: Path | None = None
) -> tuple[list[Parlamentar], list[RegistroBruto]]:
    resposta = cliente.get(f"{BASE}/senador/lista/atual.json")
    brutos = []
    if pasta_bruto:
        brutos.append(guardar(pasta_bruto, "senado", str(resposta.url), resposta.content))
    return extrair_senadores(resposta.json()), brutos
