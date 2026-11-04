"""Votações nominais do Plenário do Senado (endpoint /votacao, que substituiu
/plenario/lista/votacao). Cada item já traz a matéria e os votos de cada senador.
"""

from __future__ import annotations

from collections.abc import Iterator
from datetime import date, timedelta
from pathlib import Path

import httpx

from epb import temas
from epb.bruto import RegistroBruto, guardar
from epb.http import Cliente
from epb.merito import e_merito
from epb.modelo import CATEGORIA_POR_TIPO, Proposicao, Votacao, Voto, chave_proposicao

URL = "https://legis.senado.leg.br/dadosabertos/votacao.json"
PROCESSO = "https://legis.senado.leg.br/dadosabertos/processo/{id}.json"
JANELA = timedelta(days=60)


def janelas(inicio: date, fim: date) -> Iterator[tuple[date, date]]:
    atual = inicio
    while atual <= fim:
        ate = min(atual + JANELA - timedelta(days=1), fim)
        yield atual, ate
        atual = ate + timedelta(days=1)


def normalizar(item: dict) -> tuple[Votacao, Proposicao] | None:
    sigla = (item.get("sigla") or "").upper()
    if sigla not in CATEGORIA_POR_TIPO or not item.get("numero") or not item.get("ano"):
        return None
    if item.get("votacaoSecreta") == "S":
        return None  # voto secreto não identifica quem votou como
    chave = chave_proposicao(sigla, item["numero"], item["ano"])
    resultado = item.get("resultadoVotacao")
    votacao = Votacao(
        casa="senado",
        id_externo=str(item["codigoSessaoVotacao"]),
        data=item["dataSessao"][:10],
        descricao=item.get("descricaoVotacao") or "",
        aprovada={"A": True, "R": False}.get(resultado),
        proposicao=chave,
        merito=e_merito(item.get("descricaoVotacao") or ""),
        votos=[
            Voto(
                id_parlamentar=str(v["codigoParlamentar"]),
                nome=v.get("nomeParlamentar") or "",
                partido=v.get("siglaPartidoParlamentar") or None,
                uf=v.get("siglaUFParlamentar") or None,
                voto=v.get("siglaVotoParlamentar") or v.get("descricaoVotoParlamentar") or "",
            )
            for v in item.get("votos") or []
        ],
    )
    proposicao = Proposicao(
        chave=chave,
        sigla=sigla,
        numero=int(item["numero"]),
        ano=int(item["ano"]),
        ementa=item.get("ementa") or "",
        categoria=CATEGORIA_POR_TIPO[sigla],
        ids_externos={"senado": str(item["codigoMateria"])} if item.get("codigoMateria") else {},
    )
    return votacao, proposicao


def autores(processo: dict) -> list[dict]:
    """Autores da iniciativa no /processo do Senado (formato conferido em outubro de 2026)."""
    saida = []
    for a in sorted(processo.get("autoriaIniciativa") or [], key=lambda a: a.get("ordem") or 0):
        tipo = (a.get("siglaTipo") or "").upper()
        senador = tipo == "SENADOR"
        saida.append(
            {
                "nome": a.get("autor") or "",
                "tipo": a.get("cargo") or a.get("descricaoTipo") or "",
                "casa": "senado" if senador else None,
                "id": str(a["codigoParlamentar"])
                if senador and a.get("codigoParlamentar")
                else None,
                "partido": a.get("siglaPartido") or None,
                "uf": a.get("siglaUf") or None,
            }
        )
    return saida


def coletar(
    cliente: Cliente,
    inicio: date,
    fim: date,
    pasta_bruto: Path | None = None,
    com_autores: bool = True,
) -> tuple[list[Votacao], list[Proposicao], list[RegistroBruto]]:
    votacoes: list[Votacao] = []
    proposicoes: dict[str, Proposicao] = {}
    processos: dict[str, int] = {}
    brutos: list[RegistroBruto] = []
    for de, ate in janelas(inicio, fim):
        resposta = cliente.get(
            URL, params={"dataInicio": de.isoformat(), "dataFim": ate.isoformat()}
        )
        if pasta_bruto:
            brutos.append(guardar(pasta_bruto, "senado", str(resposta.url), resposta.content))
        for item in resposta.json() or []:
            par = normalizar(item)
            if par:
                votacoes.append(par[0])
                proposicoes.setdefault(par[1].chave, par[1])
                if item.get("idProcesso"):
                    processos.setdefault(par[1].chave, item["idProcesso"])
    if com_autores:
        for chave, id_processo in processos.items():
            try:
                processo = cliente.get(PROCESSO.format(id=id_processo)).json()
            except (httpx.HTTPError, ValueError):
                continue  # autoria é complemento: a falha não derruba a coleta de votos
            proposicoes[chave].autores = autores(processo)
            proposicoes[chave].temas_oficiais = temas.do_senado(processo)
            proposicoes[chave].temas = temas.mapear(proposicoes[chave].temas_oficiais)
    return votacoes, list(proposicoes.values()), brutos
