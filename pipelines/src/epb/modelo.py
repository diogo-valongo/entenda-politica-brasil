"""Registros normalizados, no formato das tabelas de db/migrations."""

from __future__ import annotations

import re
import unicodedata
from dataclasses import asdict, dataclass, field
from datetime import date


def slugify(texto: str) -> str:
    sem_acento = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", sem_acento.lower()).strip("-")


@dataclass
class Parlamentar:
    """Uma pessoa no exercício de um cargo legislativo, já normalizada."""

    fonte: str  # 'camara' ou 'senado'
    id_externo: str
    nome_publico: str
    nome_civil: str | None
    partido: str | None
    uf: str
    cargo: str  # 'Deputado Federal' ou 'Senador'
    inicio_mandato: date
    fim_mandato: date | None
    url_foto: str | None = None
    email: str | None = None
    extras: dict = field(default_factory=dict)

    @property
    def slug(self) -> str:
        return f"{slugify(self.nome_publico)}-{self.uf.lower()}"

    def como_dict(self) -> dict:
        d = asdict(self)
        d["inicio_mandato"] = self.inicio_mandato.isoformat()
        d["fim_mandato"] = self.fim_mandato.isoformat() if self.fim_mandato else None
        d["slug"] = self.slug
        return d
