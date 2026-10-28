"""Liga as candidaturas do TSE aos parlamentares em exercício e resume por pessoa.

O CPF é a chave: o dos deputados vem da própria Câmara (detalhe de cada deputado); o
dos senadores, que o Senado não publica, sai da candidatura de 2018 ou 2022 com o mesmo
nome civil (ou de urna), a mesma UF e o cargo de senador ou suplente. Um nome que leva a
mais de um CPF fica de fora. Com o CPF, juntam-se todas as candidaturas desde 1994 (nos
anos sem CPF, pelo título de eleitor ou pelo nome com a data de nascimento) e os bens
declarados em cada uma. O CPF não vai para o site: serve só para cruzar as fontes.
Saída: tse.json e tse.meta.json.
"""

from __future__ import annotations

import json
from collections import defaultdict
from collections.abc import Callable, Iterable
from datetime import UTC, datetime
from pathlib import Path

from epb.emendas import normalizar
from epb.fontes import tse as fonte
from epb.fontes.tse import Arquivo, Bem, Candidatura

ANOS_MANDATO = (2018, 2022)
TOP_BENS = 20
# Frações mínimas dos parlamentares em exercício com CPF e com alguma candidatura.
MINIMO_COM_CPF = 0.9


def chave(p: dict) -> str:
    return f"{p['fonte']}:{p['id_externo']}"


def _cargo_da_casa(casa: str, cargo: str) -> bool:
    cargo = normalizar(cargo)
    if casa == "camara":
        return cargo == "DEPUTADO FEDERAL"
    return cargo == "SENADOR" or "SUPLENTE" in cargo


def identificar(
    parlamentares: list[dict],
    recentes: Iterable[Candidatura],
    cpfs_camara: dict[str, str],
) -> dict[str, tuple[str, str]]:
    """'casa:id' -> (cpf, como foi achado). Quem não foi achado com segurança fica de fora."""
    # (casa, uf, nome normalizado) -> CPFs das candidaturas com esse nome.
    por_nome: dict[tuple[str, str, str], set[str]] = defaultdict(set)
    for c in recentes:
        if not c.cpf:
            continue
        for casa in ("camara", "senado"):
            if _cargo_da_casa(casa, c.cargo):
                for nome in (c.nome, c.nome_urna):
                    if nome:
                        por_nome[(casa, c.uf, normalizar(nome))].add(c.cpf)
    achados: dict[str, tuple[str, str]] = {}
    for p in parlamentares:
        k = chave(p)
        if p["fonte"] == "camara" and cpfs_camara.get(p["id_externo"]):
            achados[k] = (cpfs_camara[p["id_externo"]], "camara")
            continue
        cpfs: set[str] = set()
        for nome in (p.get("nome_civil"), p.get("nome_publico")):
            if nome:
                cpfs |= por_nome.get((p["fonte"], p["uf"], normalizar(nome)), set())
        if len(cpfs) == 1:
            achados[k] = (next(iter(cpfs)), "tse_nome")
    return achados


Ler = Callable[[int, Callable[[fonte.Coluna], bool]], Iterable[Candidatura]]


def juntar_candidaturas(
    anos: Iterable[int], ler: Ler, cpfs: set[str]
) -> dict[str, list[Candidatura]]:
    """CPF -> candidaturas, da mais nova à mais antiga.

    Primeira passada: as linhas com CPF, guardando o título e o nome com nascimento de
    cada pessoa. Segunda: nos anos em que alguma linha veio sem CPF (1994, 2024 em
    diante), as linhas sem CPF que batem com essas chaves. Uma chave de mais de uma
    pessoa é descartada."""
    achadas: dict[str, dict[str, Candidatura]] = defaultdict(dict)
    donos: dict[str, set[str]] = defaultdict(set)
    sem_cpf: list[int] = []

    def guardar(cpf: str, c: Candidatura) -> None:
        # Quem vai ao segundo turno aparece duas vezes; fica a linha do último turno.
        id_ = f"{c.ano}:{c.sq_candidato}"
        atual = achadas[cpf].get(id_)
        if not atual or c.turno > atual.turno:
            achadas[cpf][id_] = c

    for ano in anos:
        algum_sem_cpf = False

        def com_cpf(coluna: fonte.Coluna) -> bool:
            nonlocal algum_sem_cpf
            cpf = coluna("NR_CPF_CANDIDATO").strip()
            if cpf in cpfs:
                return True
            if not fonte.cpf_valido(cpf):
                algum_sem_cpf = True
            return False

        for c in ler(ano, com_cpf):
            guardar(c.cpf, c)
            for k in fonte.chaves_secundarias(c.titulo, c.nome, c.nascimento):
                donos[k].add(c.cpf)
        if algum_sem_cpf:
            sem_cpf.append(ano)
    chaves = {k: next(iter(v)) for k, v in donos.items() if len(v) == 1}

    def sem_cpf_conhecida(coluna: fonte.Coluna) -> bool:
        if fonte.cpf_valido(coluna("NR_CPF_CANDIDATO").strip()):
            return False
        return any(k in chaves for k in fonte.chaves_da_linha(coluna))

    for ano in sem_cpf:
        for c in ler(ano, sem_cpf_conhecida):
            k = next(
                k for k in fonte.chaves_secundarias(c.titulo, c.nome, c.nascimento) if k in chaves
            )
            guardar(chaves[k], c)
    return {
        cpf: sorted(cs.values(), key=lambda c: (-c.ano, c.cargo)) for cpf, cs in achadas.items()
    }


def _titulo(texto: str | None) -> str | None:
    """ "DEPUTADO FEDERAL" vira "Deputado federal"."""
    return texto[0] + texto[1:].lower() if texto else texto


def resumir_pessoa(
    candidaturas: list[Candidatura], bens: dict[str, list[Bem]], metodo: str
) -> dict:
    vitorias = [c.ano for c in candidaturas if c.eleito]
    recente = candidaturas[0]
    por_ano: dict[int, float] = {}
    itens_por_ano: dict[int, list[Bem]] = {}
    for c in candidaturas:
        lista = bens.get(f"{c.ano}:{c.sq_candidato}")
        if lista:
            por_ano[c.ano] = round(por_ano.get(c.ano, 0.0) + sum(b.valor for b in lista), 2)
            itens_por_ano.setdefault(c.ano, []).extend(lista)
    resumo_bens = None
    if por_ano:
        ultimo = max(por_ano)
        itens = sorted(itens_por_ano[ultimo], key=lambda b: -b.valor)
        resumo_bens = {
            "por_ano": {str(a): v for a, v in sorted(por_ano.items())},
            "ultimo_ano": ultimo,
            "itens_total": len(itens),
            "itens": [
                {"tipo": b.tipo, "descricao": b.descricao, "valor": round(b.valor, 2)}
                for b in itens[:TOP_BENS]
            ],
        }
    return {
        "vinculo": metodo,
        "nascimento": recente.nascimento,
        "instrucao": _titulo(recente.instrucao),
        "ocupacao": _titulo(recente.ocupacao),
        "primeira_candidatura": min(c.ano for c in candidaturas),
        "primeira_vitoria": min(vitorias) if vitorias else None,
        "vitorias": len(vitorias),
        "candidaturas": [
            {
                "ano": c.ano,
                "cargo": _titulo(c.cargo),
                "uf": c.uf,
                "municipio": c.municipio,
                "partido": c.partido,
                "numero": c.numero,
                "nome_urna": c.nome_urna,
                "resultado": _titulo(c.resultado),
                "situacao": _titulo(c.situacao_candidatura),
                "eleito": c.eleito,
            }
            for c in candidaturas
        ],
        "bens": resumo_bens,
    }


def resumir(
    achados: dict[str, tuple[str, str]],
    candidaturas: dict[str, list[Candidatura]],
    bens: dict[str, list[Bem]],
) -> dict:
    pessoas = {}
    for k, (cpf, metodo) in sorted(achados.items()):
        lista = candidaturas.get(cpf)
        if lista:
            pessoas[k] = resumir_pessoa(lista, bens, metodo)
    return {"pessoas": pessoas}


def verificar(parlamentares: list[dict], achados: dict, resumo: dict) -> list[str]:
    problemas = []
    if not parlamentares:
        return ["nenhum parlamentar para ligar (rode a coleta da Câmara e do Senado antes)"]
    for nome, n in (("CPF", len(achados)), ("candidaturas", len(resumo["pessoas"]))):
        if n / len(parlamentares) < MINIMO_COM_CPF:
            problemas.append(f"só {n} de {len(parlamentares)} parlamentares com {nome}")
    return problemas


def gravar(pasta: Path, resumo: dict, arquivos: list[Arquivo], extras: dict) -> None:
    pasta.mkdir(parents=True, exist_ok=True)
    (pasta / "tse.json").write_text(json.dumps(resumo, ensure_ascii=False), encoding="utf-8")
    meta = {
        "fonte": "tse",
        "coletado_em": datetime.now(UTC).isoformat(),
        "urls": [a.url for a in arquivos],
        "sha256": [a.sha256 for a in arquivos],
        **extras,
    }
    (pasta / "tse.meta.json").write_text(
        json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8"
    )
