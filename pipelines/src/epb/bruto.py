"""Guarda cada resposta original com data e hash, para provar a proveniência."""

from __future__ import annotations

import hashlib
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path


@dataclass(frozen=True)
class RegistroBruto:
    orgao: str
    url: str
    coletado_em: datetime
    sha256: str
    caminho: Path


def guardar(
    base: Path,
    orgao: str,
    url: str,
    conteudo: bytes,
    agora: datetime | None = None,
    extensao: str = "json",
) -> RegistroBruto:
    agora = agora or datetime.now(UTC)
    sha = hashlib.sha256(conteudo).hexdigest()
    pasta = base / orgao / agora.strftime("%Y/%m/%d")
    pasta.mkdir(parents=True, exist_ok=True)
    # O hash no nome evita duplicar a mesma resposta coletada duas vezes no dia.
    caminho = pasta / f"{sha[:16]}.{extensao}"
    if not caminho.exists():
        caminho.write_bytes(conteudo)
    return RegistroBruto(orgao=orgao, url=url, coletado_em=agora, sha256=sha, caminho=caminho)
