"""Junta as votações das duas Casas e grava o que o site usa.

Saída em <pasta>/: votacoes.jsonl (uma votação por linha, com os votos),
proposicoes.jsonl (uma por chave, com ids nas duas Casas) e votacoes.meta.json.
"""

from __future__ import annotations

import json
from datetime import UTC, date, datetime
from pathlib import Path

from epb.bruto import RegistroBruto
from epb.modelo import Proposicao, Votacao

MAX_VOTOS = {"camara": 513, "senado": 81}


def juntar_proposicoes(*listas: list[Proposicao]) -> list[Proposicao]:
    """Une a mesma proposição vinda das duas Casas; a situação da Câmara tem prioridade."""
    juntas: dict[str, Proposicao] = {}
    for lista in listas:
        for p in lista:
            atual = juntas.get(p.chave)
            if atual is None:
                juntas[p.chave] = Proposicao(
                    **{
                        **p.__dict__,
                        "ids_externos": dict(p.ids_externos),
                        "temas_oficiais": list(p.temas_oficiais),
                        "temas": list(p.temas),
                    }
                )
                continue
            atual.ids_externos.update(p.ids_externos)
            atual.situacao = atual.situacao or p.situacao
            atual.ementa = atual.ementa or p.ementa
            if not atual.autores:
                atual.autores, atual.outros_signatarios = p.autores, p.outros_signatarios
            # Os temas da Câmara vêm primeiro; os do Senado completam.
            atual.temas_oficiais = atual.temas_oficiais + p.temas_oficiais
            atual.temas = atual.temas + [t for t in p.temas if t not in atual.temas]
    return sorted(juntas.values(), key=lambda p: (-p.ano, p.sigla, -p.numero))


def verificar(votacoes: list[Votacao], proposicoes: list[Proposicao]) -> list[str]:
    problemas = []
    for casa, maximo in MAX_VOTOS.items():
        da_casa = [v for v in votacoes if v.casa == casa]
        if not da_casa:
            problemas.append(f"nenhuma votação nominal da {casa}")
        excesso = [v.id_externo for v in da_casa if len(v.votos) > maximo]
        if excesso:
            problemas.append(f"{casa}: votações com mais votos que cadeiras: {excesso[:3]}")
    chaves = {p.chave for p in proposicoes}
    orfas = {v.proposicao for v in votacoes} - chaves
    if orfas:
        problemas.append(f"votações sem proposição: {sorted(orfas)[:3]}")
    return problemas


def gravar(
    pasta: Path,
    votacoes: list[Votacao],
    proposicoes: list[Proposicao],
    brutos: list[RegistroBruto],
    desde: date,
) -> None:
    pasta.mkdir(parents=True, exist_ok=True)
    with (pasta / "votacoes.jsonl").open("w", encoding="utf-8") as f:
        for v in sorted(votacoes, key=lambda v: (v.data, v.id_externo), reverse=True):
            f.write(json.dumps(v.como_dict(), ensure_ascii=False) + "\n")
    with (pasta / "proposicoes.jsonl").open("w", encoding="utf-8") as f:
        for p in proposicoes:
            f.write(json.dumps(p.como_dict(), ensure_ascii=False) + "\n")
    meta = {
        "fonte": "votacoes",
        "desde": desde.isoformat(),
        "coletado_em": datetime.now(UTC).isoformat(),
        "urls": [b.url for b in brutos],
        "sha256": [b.sha256 for b in brutos],
    }
    (pasta / "votacoes.meta.json").write_text(
        json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8"
    )
