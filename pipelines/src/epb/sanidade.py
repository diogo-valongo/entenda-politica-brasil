"""Testes de sanidade rodados antes de publicar uma coleta.

Se algum falhar, a coleta daquela fonte não é carregada e o job falha,
para que alguém olhe antes de o site mostrar dado quebrado.
"""

from __future__ import annotations

from collections import Counter

from epb.modelo import Parlamentar

UFS = {
    "AC",
    "AL",
    "AP",
    "AM",
    "BA",
    "CE",
    "DF",
    "ES",
    "GO",
    "MA",
    "MT",
    "MS",
    "MG",
    "PA",
    "PB",
    "PR",
    "PE",
    "PI",
    "RJ",
    "RN",
    "RS",
    "RO",
    "RR",
    "SC",
    "SP",
    "SE",
    "TO",
}
# Faixas toleram licenças e substituições, que mudam a contagem por alguns dias.
FAIXA_DEPUTADOS = (500, 520)
FAIXA_SENADORES = (78, 84)


def verificar(parlamentares: list[Parlamentar], faixa: tuple[int, int]) -> list[str]:
    problemas: list[str] = []
    total = len(parlamentares)
    if not faixa[0] <= total <= faixa[1]:
        problemas.append(f"total de {total} fora da faixa esperada {faixa}")

    ids = Counter(p.id_externo for p in parlamentares)
    repetidos = [i for i, n in ids.items() if n > 1]
    if repetidos:
        problemas.append(f"ids repetidos: {repetidos[:5]}")

    ufs_invalidas = sorted({p.uf for p in parlamentares if p.uf not in UFS})
    if ufs_invalidas:
        problemas.append(f"UFs inválidas: {ufs_invalidas}")

    ufs_presentes = {p.uf for p in parlamentares}
    if total >= faixa[0] and ufs_presentes != UFS:
        problemas.append(f"UFs sem representante: {sorted(UFS - ufs_presentes)}")

    sem_inicio = [p.id_externo for p in parlamentares if p.inicio_mandato is None]
    if sem_inicio:
        problemas.append(f"{len(sem_inicio)} sem data de início de mandato")
    return problemas
