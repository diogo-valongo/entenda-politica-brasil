"""Votações nominais do Plenário da Câmara, a partir dos arquivos anuais em lote.

Os arquivos anuais (votacoes, votacoesVotos, votacoesProposicoes,
votacoesOrientacoes) trazem o ano inteiro em poucas requisições, em vez de uma
chamada por votação. Formatos conferidos em amostras reais de outubro de 2026.
"""

from __future__ import annotations

from collections import defaultdict
from pathlib import Path

import httpx

from epb import temas
from epb.bruto import RegistroBruto, guardar
from epb.http import Cliente
from epb.merito import e_merito
from epb.modelo import CATEGORIA_POR_TIPO, Proposicao, Votacao, Voto, chave_proposicao

LOTE = "https://dadosabertos.camara.leg.br/arquivos/{arquivo}/json/{arquivo}-{ano}.json"
API = "https://dadosabertos.camara.leg.br/api/v2"
ID_PLENARIO = 180
# Quando uma votação cita mais de uma proposição acompanhada, fica a de maior peso.
PRIORIDADE = ["PEC", "PLP", "PL", "MPV", "PLV", "PDL", "PLN"]


def _lista(corpo) -> list[dict]:
    return corpo.get("dados", []) if isinstance(corpo, dict) else corpo


def baixar(
    cliente: Cliente, arquivo: str, ano: int, pasta_bruto: Path | None
) -> tuple[list[dict], RegistroBruto | None]:
    resposta = cliente.get(LOTE.format(arquivo=arquivo, ano=ano))
    registro = (
        guardar(pasta_bruto, "camara", str(resposta.url), resposta.content) if pasta_bruto else None
    )
    return _lista(resposta.json()), registro


def escolher_proposicao(candidatas: list[dict], descricao: str) -> dict | None:
    acompanhadas = [p for p in candidatas if p.get("siglaTipo") in CATEGORIA_POR_TIPO]
    if not acompanhadas:
        return None
    citadas = [p for p in acompanhadas if f"nº {p['numero']:,}".replace(",", ".") in descricao]
    grupo = citadas or acompanhadas
    return min(grupo, key=lambda p: PRIORIDADE.index(p["siglaTipo"]))


def montar(
    votacoes: list[dict],
    votos: list[dict],
    proposicoes: list[dict],
    orientacoes: list[dict],
) -> tuple[list[Votacao], list[Proposicao]]:
    """Junta os quatro arquivos de um ano. Função pura, testada com amostras reais."""
    votos_por_votacao: dict[str, list[Voto]] = defaultdict(list)
    for v in votos:
        dep = v.get("deputado_") or {}
        votos_por_votacao[v["idVotacao"]].append(
            Voto(
                id_parlamentar=str(dep.get("id")),
                nome=dep.get("nome") or "",
                partido=dep.get("siglaPartido") or None,
                uf=dep.get("siglaUf") or None,
                voto=v.get("voto") or v.get("tipoVoto") or "",
            )
        )
    props_por_votacao: dict[str, list[dict]] = defaultdict(list)
    for p in proposicoes:
        if p.get("proposicao_"):
            props_por_votacao[p["idVotacao"]].append(p["proposicao_"])
    orient_por_votacao: dict[str, dict[str, str]] = defaultdict(dict)
    for o in orientacoes:
        if o.get("orientacao"):
            orient_por_votacao[o["idVotacao"]][o["siglaBancada"]] = o["orientacao"]

    saida: list[Votacao] = []
    props: dict[str, Proposicao] = {}
    for v in votacoes:
        if int(v.get("idOrgao") or 0) != ID_PLENARIO or v["id"] not in votos_por_votacao:
            continue
        descricao = v.get("descricao") or ""
        p = escolher_proposicao(props_por_votacao.get(v["id"], []), descricao)
        if not p:
            continue
        chave = chave_proposicao(p["siglaTipo"], p["numero"], p["ano"])
        aprovacao = v.get("aprovacao")
        saida.append(
            Votacao(
                casa="camara",
                id_externo=v["id"],
                data=v["data"][:10],
                descricao=descricao,
                aprovada=None if aprovacao in (None, "") else bool(int(aprovacao)),
                proposicao=chave,
                merito=e_merito(descricao),
                votos=votos_por_votacao[v["id"]],
                orientacoes=orient_por_votacao.get(v["id"], {}),
            )
        )
        props.setdefault(
            chave,
            Proposicao(
                chave=chave,
                sigla=p["siglaTipo"],
                numero=int(p["numero"]),
                ano=int(p["ano"]),
                ementa=p.get("ementa") or "",
                categoria=CATEGORIA_POR_TIPO[p["siglaTipo"]],
                ids_externos={"camara": str(p["id"])},
            ),
        )
    return saida, list(props.values())


def situacao(cliente: Cliente, id_proposicao: str) -> str | None:
    dados = cliente.get(f"{API}/proposicoes/{id_proposicao}").json()["dados"]
    return (dados.get("statusProposicao") or {}).get("descricaoSituacao")


def autores(corpo: dict) -> tuple[list[dict], int]:
    """Proponentes em ordem de assinatura; os demais só apoiaram com a assinatura."""
    lista = sorted(_lista(corpo), key=lambda a: a.get("ordemAssinatura") or 0)
    principais = [a for a in lista if a.get("proponente") == 1] or lista[:1]
    saida = []
    for a in principais:
        uri = a.get("uri") or ""
        e_deputado = "/deputados/" in uri
        saida.append(
            {
                "nome": a.get("nome") or "",
                "tipo": a.get("tipo") or "",
                "casa": "camara" if e_deputado else None,
                "id": uri.rsplit("/", 1)[-1] if e_deputado else None,
                "partido": None,
                "uf": None,
            }
        )
    return saida, len(lista) - len(principais)


def coletar(
    cliente: Cliente, anos: list[int], pasta_bruto: Path | None = None, com_situacao: bool = True
) -> tuple[list[Votacao], list[Proposicao], list[RegistroBruto]]:
    votacoes: list[Votacao] = []
    props: dict[str, Proposicao] = {}
    brutos: list[RegistroBruto] = []
    for ano in anos:
        partes = {}
        for arquivo in ("votacoes", "votacoesVotos", "votacoesProposicoes", "votacoesOrientacoes"):
            partes[arquivo], registro = baixar(cliente, arquivo, ano, pasta_bruto)
            if registro:
                brutos.append(registro)
        v, p = montar(
            partes["votacoes"],
            partes["votacoesVotos"],
            partes["votacoesProposicoes"],
            partes["votacoesOrientacoes"],
        )
        votacoes.extend(v)
        for item in p:
            props.setdefault(item.chave, item)
    if com_situacao:
        for p in props.values():
            id_camara = p.ids_externos["camara"]
            p.situacao = situacao(cliente, id_camara)
            corpo = cliente.get(f"{API}/proposicoes/{id_camara}/autores").json()
            p.autores, p.outros_signatarios = autores(corpo)
            try:
                corpo_temas = cliente.get(f"{API}/proposicoes/{id_camara}/temas").json()
            except (httpx.HTTPError, ValueError):
                continue  # o tema é complemento: a falha não derruba a coleta de votos
            p.temas_oficiais = temas.da_camara(corpo_temas)
            p.temas = temas.mapear(p.temas_oficiais)
    return votacoes, list(props.values()), brutos
