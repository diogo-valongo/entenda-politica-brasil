"""Junta as sanções do CEIS e do CNEP ao resumo do TSE, pelo CPF de cada parlamentar."""

from __future__ import annotations

from collections import defaultdict

from epb.fontes.sancoes import Sancao


def anexar(resumo: dict, achados: dict[str, tuple[str, str]], sancoes: list[Sancao]) -> None:
    por_cpf: dict[str, list[Sancao]] = defaultdict(list)
    for s in sancoes:
        por_cpf[s.cpf].append(s)
    for chave, pessoa in resumo["pessoas"].items():
        cpf = achados[chave][0]
        lista = sorted(por_cpf.get(cpf, []), key=lambda s: _ordem(s.inicio), reverse=True)
        pessoa["sancoes"] = [s.para_site() for s in lista]


def _ordem(data: str | None) -> str:
    """DD/MM/AAAA vira AAAAMMDD para ordenar."""
    if not data or data.count("/") != 2:
        return ""
    d, m, a = data.split("/")
    return f"{a}{m}{d}"
