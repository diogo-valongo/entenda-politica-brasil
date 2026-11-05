"""Dados de um estado para a página /mapa/estados/<uf>: assembleia, eleições e governo.

Por enquanto só o Rio de Janeiro: a Alerj vem do site da Assembleia (epb.fontes.alerj)
e as eleições, dos arquivos de candidaturas do TSE, já usados nos perfis. O portal do
governo do estado (rj.gov.br) recusa conexões vindas do GitHub Actions, então quem
governa e os secretários ficam no texto curado em content/estados/rj.md até haver uma
fonte que dê para ler.

Grava estado-<uf>.json, lido por apps/web/src/lib/estado.ts.
"""

from __future__ import annotations

import json
from datetime import UTC, datetime
from pathlib import Path

from epb.fontes import tse as fonte_tse
from epb.fontes.alerj import nome_proprio

CARGOS_ELEICAO = (
    "GOVERNADOR",
    "VICE-GOVERNADOR",
    "SENADOR",
    "DEPUTADO FEDERAL",
    "DEPUTADO ESTADUAL",
)


def _frase(texto: str | None) -> str | None:
    """ "DEPUTADO ESTADUAL" vira "Deputado estadual"."""
    return texto[0] + texto[1:].lower() if texto else texto


def eleicao(caminho_zip: Path, uf: str, ano: int, url: str) -> dict:
    """Eleitos de uma UF numa eleição geral. Quando há segundo turno, vale a linha do
    último turno de cada candidato."""

    def filtro(coluna) -> bool:
        return coluna("SG_UF") == uf and coluna("DS_CARGO") in CARGOS_ELEICAO

    por_candidato: dict[str, fonte_tse.Candidatura] = {}
    for linha in fonte_tse.linhas(caminho_zip, filtro):
        c = fonte_tse.candidatura(linha)
        atual = por_candidato.get(c.sq_candidato)
        if atual is None or c.turno > atual.turno:
            por_candidato[c.sq_candidato] = c
    eleitos = sorted(
        (c for c in por_candidato.values() if c.eleito),
        key=lambda c: (CARGOS_ELEICAO.index(c.cargo), c.nome_urna),
    )
    return {
        "ano": ano,
        "url": url,
        "candidatos": len(por_candidato),
        "candidaturas": [
            {
                "cargo": _frase(c.cargo),
                "turno": c.turno,
                "nome_urna": nome_proprio(c.nome_urna),
                "partido": c.partido,
                "numero": c.numero,
                "resultado": _frase(c.resultado),
                "eleito": True,
            }
            for c in eleitos
        ],
    }


# Quantos eleitos uma eleição geral no RJ precisa ter: 1 governador, 1 vice, 46 deputados
# federais e 70 estaduais; senadores são 1 ou 2, conforme o ano.
ESPERADO_RJ = {
    "Governador": 1,
    "Vice-governador": 1,
    "Deputado federal": 46,
    "Deputado estadual": 70,
}


def verificar_eleicao(dados: dict, esperado: dict[str, int] = ESPERADO_RJ) -> list[str]:
    """Problemas de uma eleição já apurada. Sem nenhum eleito, o TSE ainda não publicou
    o resultado, o que não é erro: a página diz isso."""
    eleitos = dados["candidaturas"]
    if not eleitos:
        return []
    contagem: dict[str, int] = {}
    for c in eleitos:
        contagem[c["cargo"]] = contagem.get(c["cargo"], 0) + 1
    return [
        f"{dados['ano']}: {contagem.get(cargo, 0)} eleitos para {cargo} (esperado {n})"
        for cargo, n in esperado.items()
        if contagem.get(cargo, 0) != n
    ]


def gravar(pasta: Path, uf: str, dados: dict) -> Path:
    pasta.mkdir(parents=True, exist_ok=True)
    arquivo = pasta / f"estado-{uf.lower()}.json"
    corpo = {"uf": uf.upper(), "coletado_em": datetime.now(UTC).isoformat(), **dados}
    arquivo.write_text(json.dumps(corpo, ensure_ascii=False, indent=1), encoding="utf-8")
    return arquivo
