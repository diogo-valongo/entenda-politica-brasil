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


# Tipos que o site acompanha, por categoria (ver proposicao.categoria no banco).
CATEGORIA_POR_TIPO = {
    "PEC": "constitucional",
    "PL": "legislativa",
    "PLP": "legislativa",
    "MPV": "legislativa",
    "PLV": "legislativa",
    "PDL": "legislativa",
    "PLN": "estrutural",
}


def chave_proposicao(sigla: str, numero: int | str, ano: int | str) -> str:
    """Desde 2019 a proposição mantém o mesmo número nas duas Casas."""
    return f"{sigla.upper()}-{int(numero)}-{int(ano)}"


@dataclass
class Voto:
    id_parlamentar: str
    nome: str
    partido: str | None
    uf: str | None
    voto: str  # como a Casa registra: Sim, Não, Abstenção, Obstrução, Artigo 17...


@dataclass
class Votacao:
    casa: str  # 'camara' ou 'senado'
    id_externo: str
    data: str  # AAAA-MM-DD
    descricao: str
    aprovada: bool | None
    proposicao: str  # chave_proposicao
    merito: bool  # True quando a votação decide o texto da proposição (ver epb.merito)
    votos: list[Voto] = field(default_factory=list)
    orientacoes: dict[str, str] = field(default_factory=dict)  # bancada -> orientação

    def como_dict(self) -> dict:
        return asdict(self)


@dataclass
class Proposicao:
    chave: str
    sigla: str
    numero: int
    ano: int
    ementa: str
    categoria: str
    situacao: str | None = None
    ids_externos: dict[str, str] = field(default_factory=dict)
    # Autores principais, na ordem de assinatura: {nome, tipo, casa, id, partido, uf}.
    autores: list[dict] = field(default_factory=list)
    # Quem só assinou para apoiar (PECs pedem 171 assinaturas na Câmara).
    outros_signatarios: int = 0
    # Classificações oficiais como a fonte escreve ("Saúde", "Política Social / Saúde")
    # e os temas do site que saem delas (ver epb.temas), do mais relevante para o menos.
    temas_oficiais: list[str] = field(default_factory=list)
    temas: list[str] = field(default_factory=list)

    def como_dict(self) -> dict:
        return asdict(self)
