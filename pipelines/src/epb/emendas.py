"""Liga as emendas aos parlamentares em exercício e resume por pessoa.

O arquivo de emendas identifica o autor só pelo nome usado no Orçamento, sem o id da
Câmara ou do Senado. O casamento é pelo nome parlamentar (ou civil) sem acentos; um
nome que serve a mais de uma pessoa fica de fora, para não atribuir emenda a quem não
a fez. Saída: emendas.json e emendas.meta.json.
"""

from __future__ import annotations

import json
import re
import unicodedata
from collections import defaultdict
from datetime import UTC, datetime
from pathlib import Path

from epb.bruto import RegistroBruto
from epb.fontes.emendas import Emenda

TOP = 10
MINIMO_LINHAS = 50_000
# Fração mínima dos parlamentares em exercício com alguma emenda individual.
MINIMO_CASADOS = 0.6


def normalizar(nome: str) -> str:
    sem_acento = unicodedata.normalize("NFD", nome.upper())
    sem_acento = "".join(c for c in sem_acento if unicodedata.category(c) != "Mn")
    return " ".join(re.findall(r"[A-Z0-9]+", sem_acento))


def indice_de_nomes(parlamentares: list[dict]) -> dict[str, str]:
    """Nome normalizado -> 'casa:id'. Nomes de mais de uma pessoa são descartados."""
    donos: dict[str, set[str]] = defaultdict(set)
    for p in parlamentares:
        chave = f"{p['fonte']}:{p['id_externo']}"
        for nome in (p.get("nome_publico"), p.get("nome_civil")):
            if nome:
                donos[normalizar(nome)].add(chave)
    return {nome: next(iter(c)) for nome, c in donos.items() if len(c) == 1}


def _r(valor: float) -> float:
    return round(valor, 2)


def resumir_pessoa(emendas: list[Emenda]) -> dict:
    por_ano: dict[int, dict[str, float]] = defaultdict(lambda: defaultdict(float))
    por_funcao: dict[str, dict[str, float]] = defaultdict(lambda: defaultdict(float))
    locais: dict[str, dict[str, float]] = defaultdict(lambda: defaultdict(float))
    por_tipo: dict[str, dict[str, float]] = defaultdict(lambda: defaultdict(float))
    codigos: dict[str, dict] = {}
    for e in emendas:
        grupos = (por_ano[e.ano], por_funcao[e.funcao or "Sem área"], locais[e.localidade])
        for grupo in (*grupos, por_tipo[e.tipo]):
            grupo["empenhado"] += e.empenhado
            grupo["pago"] += e.pago
        # Uma emenda pode aparecer em várias linhas (uma por localidade).
        chave = e.codigo or f"{e.ano}-{e.numero}"
        c = codigos.setdefault(
            chave,
            {
                "codigo": e.codigo,
                "ano": e.ano,
                "tipo": e.tipo,
                "funcao": e.funcao,
                "localidade": e.localidade,
                "empenhado": 0.0,
                "pago": 0.0,
                "url": e.url,
            },
        )
        c["empenhado"] += e.empenhado
        c["pago"] += e.pago

    def lista(grupos: dict, campo: str) -> list[dict]:
        ordenado = sorted(grupos.items(), key=lambda x: -x[1]["empenhado"])[:TOP]
        return [
            {campo: k, "empenhado": _r(v["empenhado"]), "pago": _r(v["pago"])} for k, v in ordenado
        ]

    maiores = sorted(codigos.values(), key=lambda c: -c["empenhado"])[:TOP]
    return {
        "emendas": len(codigos),
        "empenhado": _r(sum(e.empenhado for e in emendas)),
        "pago": _r(sum(e.pago for e in emendas)),
        "por_ano": {
            str(a): {"empenhado": _r(v["empenhado"]), "pago": _r(v["pago"])}
            for a, v in sorted(por_ano.items())
        },
        "por_tipo": lista(por_tipo, "tipo"),
        "por_funcao": lista(por_funcao, "funcao"),
        "localidades": lista(locais, "localidade"),
        "maiores": [{**c, "empenhado": _r(c["empenhado"]), "pago": _r(c["pago"])} for c in maiores],
    }


def resumir(emendas: list[Emenda], parlamentares: list[dict]) -> dict:
    nomes = indice_de_nomes(parlamentares)
    grupos: dict[str, list[Emenda]] = defaultdict(list)
    for e in emendas:
        chave = nomes.get(normalizar(e.autor))
        if chave:
            grupos[chave].append(e)
    return {"pessoas": {k: resumir_pessoa(v) for k, v in sorted(grupos.items())}}


def verificar(emendas: list[Emenda], resumo: dict, parlamentares: list[dict]) -> list[str]:
    problemas = []
    if len(emendas) < MINIMO_LINHAS:
        problemas.append(f"só {len(emendas)} linhas de emendas (mínimo {MINIMO_LINHAS})")
    if parlamentares:
        fracao = len(resumo["pessoas"]) / len(parlamentares)
        if fracao < MINIMO_CASADOS:
            problemas.append(
                f"só {len(resumo['pessoas'])} de {len(parlamentares)} parlamentares com emendas"
            )
    return problemas


def gravar(pasta: Path, resumo: dict, brutos: list[RegistroBruto]) -> None:
    pasta.mkdir(parents=True, exist_ok=True)
    (pasta / "emendas.json").write_text(json.dumps(resumo, ensure_ascii=False), encoding="utf-8")
    meta = {
        "fonte": "emendas",
        "coletado_em": datetime.now(UTC).isoformat(),
        "urls": [b.url for b in brutos],
        "sha256": [b.sha256 for b in brutos],
    }
    (pasta / "emendas.meta.json").write_text(
        json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8"
    )
