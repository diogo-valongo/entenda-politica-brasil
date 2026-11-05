"""Ministros e ministras, da lista oficial do Planalto.

A página "Ministros e Ministras" do Planalto traz, em pares, o cargo em negrito
("Ministro de Estado da Saúde") e o nome logo abaixo. É a única lista oficial com
todos os titulares numa página só. O Planalto às vezes responde a robôs com uma
verificação de "humano"; nesse caso a coleta devolve nada e quem chama usa a
cópia conferida à mão em content/executivo/governo.json.
"""

from __future__ import annotations

import html as html_lib
import json
import re
import unicodedata
from dataclasses import dataclass
from pathlib import Path

URL_MINISTROS = "https://www.gov.br/planalto/pt-br/conheca-a-presidencia/ministros-e-ministras"
CONFERIDO = Path(__file__).resolve().parents[4] / "content" / "executivo" / "governo.json"

_PAR = re.compile(r"<strong>(.*?)</strong>\s*</p>\s*<p[^>]*>(.*?)</p>", re.IGNORECASE | re.DOTALL)
_TAGS = re.compile(r"<[^>]+>")
_ATUALIZADO = re.compile(r"Atualizado em\s*(\d{2})/(\d{2})/(\d{4})")
_VERIFICACAO = re.compile(r"human visitor|What code is in the image", re.IGNORECASE)
# Palavras que não ajudam a casar o cargo com o nome do órgão no SIORG.
_VAZIAS = {
    "a",
    "o",
    "e",
    "da",
    "do",
    "das",
    "dos",
    "de",
    "republica",
    "presidencia",
    "ministro",
    "ministra",
    "ministerio",
    "estado",
    "chefe",
}


@dataclass(frozen=True)
class Ministro:
    cargo: str
    nome: str


def _texto(trecho: str) -> str:
    return " ".join(html_lib.unescape(_TAGS.sub(" ", trecho)).split())


def pede_verificacao(html: str) -> bool:
    return bool(_VERIFICACAO.search(html))


def extrair(html: str) -> list[Ministro]:
    """Pares cargo (em negrito) e nome (no parágrafo seguinte)."""
    lista = []
    for cargo, nome in _PAR.findall(html):
        cargo, nome = _texto(cargo), _texto(nome)
        if cargo and nome and len(nome.split()) >= 2 and len(nome) <= 80:
            lista.append(Ministro(cargo=cargo, nome=nome))
    return lista


def atualizado_em(html: str) -> str | None:
    m = _ATUALIZADO.search(html)
    return f"{m.group(3)}-{m.group(2)}-{m.group(1)}" if m else None


def _palavras(texto: str) -> frozenset[str]:
    sem_acento = unicodedata.normalize("NFD", texto.lower())
    sem_acento = "".join(c for c in sem_acento if unicodedata.category(c) != "Mn")
    return frozenset(re.findall(r"[a-z]+", sem_acento)) - _VAZIAS


def casar(nome_orgao: str, ministros: list[Ministro]) -> Ministro | None:
    """O ministro cujo cargo tem as mesmas palavras do nome do órgão (pelo menos 80%)."""
    alvo = _palavras(nome_orgao)
    melhor, nota = None, 0.0
    for m in ministros:
        outras = _palavras(m.cargo)
        if not alvo or not outras:
            continue
        jaccard = len(alvo & outras) / len(alvo | outras)
        if jaccard > nota:
            melhor, nota = m, jaccard
    return melhor if nota >= 0.8 else None


def conferidos(arquivo: Path = CONFERIDO) -> tuple[list[Ministro], str | None, str]:
    """A cópia conferida à mão: lista, data em que foi conferida e endereço da fonte."""
    if not arquivo.exists():
        return [], None, URL_MINISTROS
    dados = json.loads(arquivo.read_text(encoding="utf-8"))
    bloco = dados.get("ministros") or {}
    lista = [Ministro(cargo=m["cargo"], nome=m["nome"]) for m in bloco.get("lista", [])]
    return lista, dados.get("conferido_em"), bloco.get("url", URL_MINISTROS)
