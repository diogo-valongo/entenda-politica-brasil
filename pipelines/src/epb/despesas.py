"""Resume a cota parlamentar por pessoa e grava o que o site usa.

O site não precisa de cada uma das centenas de milhares de notas: mostra total por
ano e por mês, por tipo de despesa, os maiores fornecedores e as maiores notas,
com link para o documento quando a Casa publica. Saída: despesas.json e
despesas.meta.json.
"""

from __future__ import annotations

import json
from collections import defaultdict
from datetime import UTC, datetime
from pathlib import Path

from epb.bruto import RegistroBruto
from epb.fontes.cotas import Despesa

TOP = 10
# Uma Casa com menos despesas que isso num ano indica arquivo truncado.
MINIMO_POR_ANO = {"camara": 1000, "senado": 300}


def _centavos(valor: float) -> float:
    return round(valor, 2)


def resumir_pessoa(despesas: list[Despesa]) -> dict:
    por_ano: dict[int, float] = defaultdict(float)
    por_mes: dict[str, float] = defaultdict(float)
    por_tipo: dict[str, float] = defaultdict(float)
    fornecedores: dict[str, dict] = {}
    for d in despesas:
        por_ano[d.ano] += d.valor
        por_mes[f"{d.ano}-{d.mes:02d}"] += d.valor
        por_tipo[d.tipo] += d.valor
        chave = d.cnpj_cpf or d.fornecedor
        f = fornecedores.setdefault(
            chave, {"nome": d.fornecedor, "cnpj_cpf": d.cnpj_cpf, "total": 0.0, "notas": 0}
        )
        f["total"] += d.valor
        f["notas"] += 1

    maiores = sorted(despesas, key=lambda d: d.valor, reverse=True)[:TOP]
    return {
        "total": _centavos(sum(por_ano.values())),
        "notas": len(despesas),
        "por_ano": {str(a): _centavos(v) for a, v in sorted(por_ano.items())},
        "por_mes": {m: _centavos(v) for m, v in sorted(por_mes.items())},
        "por_tipo": [
            {"tipo": t, "total": _centavos(v)}
            for t, v in sorted(por_tipo.items(), key=lambda x: -x[1])
        ],
        "fornecedores": [
            {**f, "total": _centavos(f["total"])}
            for f in sorted(fornecedores.values(), key=lambda f: -f["total"])[:TOP]
        ],
        "maiores": [
            {
                "data": d.data,
                "tipo": d.tipo,
                "fornecedor": d.fornecedor,
                "cnpj_cpf": d.cnpj_cpf,
                "valor": _centavos(d.valor),
                "url": d.url_documento,
            }
            for d in maiores
        ],
    }


def resumir(despesas: list[Despesa]) -> dict:
    grupos: dict[str, list[Despesa]] = defaultdict(list)
    for d in despesas:
        grupos[f"{d.casa}:{d.id_parlamentar}"].append(d)
    pessoas = {chave: resumir_pessoa(lista) for chave, lista in sorted(grupos.items())}

    # Mediana do gasto anual de quem teve despesa no ano, para dar escala ao perfil.
    medianas: dict[str, dict[str, float]] = {}
    for casa in ("camara", "senado"):
        por_ano: dict[str, list[float]] = defaultdict(list)
        for chave, p in pessoas.items():
            if chave.startswith(casa + ":"):
                for ano, total in p["por_ano"].items():
                    por_ano[ano].append(total)
        medianas[casa] = {ano: _centavos(_mediana(v)) for ano, v in sorted(por_ano.items())}
    return {"pessoas": pessoas, "medianas": medianas}


def _mediana(valores: list[float]) -> float:
    v = sorted(valores)
    meio = len(v) // 2
    return v[meio] if len(v) % 2 else (v[meio - 1] + v[meio]) / 2


def verificar(despesas: list[Despesa], anos: list[int], ano_corrente: int) -> list[str]:
    problemas = []
    contagem: dict[tuple[str, int], int] = defaultdict(int)
    for d in despesas:
        contagem[(d.casa, d.ano)] += 1
    for casa, minimo in MINIMO_POR_ANO.items():
        for ano in anos:
            # Em janeiro o ano corrente ainda tem poucas notas.
            if ano == ano_corrente:
                continue
            if contagem[(casa, ano)] < minimo:
                problemas.append(f"{casa} {ano}: só {contagem[(casa, ano)]} despesas")
    return problemas


def gravar(pasta: Path, resumo: dict, anos: list[int], brutos: list[RegistroBruto]) -> None:
    pasta.mkdir(parents=True, exist_ok=True)
    (pasta / "despesas.json").write_text(json.dumps(resumo, ensure_ascii=False), encoding="utf-8")
    meta = {
        "fonte": "despesas",
        "anos": anos,
        "coletado_em": datetime.now(UTC).isoformat(),
        "urls": [b.url for b in brutos],
        "sha256": [b.sha256 for b in brutos],
    }
    (pasta / "despesas.meta.json").write_text(
        json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8"
    )
