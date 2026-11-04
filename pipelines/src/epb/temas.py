"""Temas das proposições em linguagem do dia a dia.

O site agrupa os projetos por assunto (saúde, segurança, impostos...) em vez de
pelo tipo jurídico. A base são as classificações oficiais: os temas da Câmara
(/proposicoes/{id}/temas) e as classificações do Senado (/processo, campo
classificacoes). Cada uma é traduzida para um dos temas do site pelas regras
abaixo, aplicadas em ordem. O resumo feito pela IA escolhe o tema principal
entre os mesmos ids; o site junta tudo em apps/web/src/lib/temas.ts.

Mantenha os ids iguais aos de apps/web/src/lib/temas.ts.
"""

from __future__ import annotations

import re
import unicodedata

TEMAS: dict[str, str] = {
    "seguranca": "Segurança e crime",
    "direitos": "Direitos e cidadania",
    "impostos": "Impostos e contas públicas",
    "economia": "Trabalho e economia",
    "saude": "Saúde",
    "educacao": "Educação, cultura e esporte",
    "ambiente": "Meio ambiente, terra e campo",
    "infraestrutura": "Cidades, transporte e energia",
    "previdencia": "Previdência e assistência",
    "governo": "Governo, Justiça e eleições",
}

# Regras sobre o texto oficial sem acento e em minúsculas, da mais específica para
# a mais geral. Valem para os nomes da Câmara ("Direito Penal e Processual Penal")
# e para a hierarquia do Senado ("Política Social / Trabalho e Emprego / Jornada").
# Cada palavra casa no começo de uma palavra ("cultura" não pega "agricultura").
# None = classificação que não vira tema (homenagens, por exemplo).
_REGRAS: list[tuple[str | None, list[str]]] = [
    (None, ["homenage", "datas comemorativas", "denominacao"]),
    ("previdencia", ["previdencia", "assistencia social", "aposentadoria", "seguridade"]),
    ("saude", ["saude", "sanitari", "medicament"]),
    (
        "seguranca",
        ["penal", "seguranca publica", "defesa e seguranca", "crime", "policia"]
        + ["sistema prisional", "armas"],
    ),
    (
        "direitos",
        ["direitos humanos", "minorias", "mulher", "crianca", "adolescente", "idoso"]
        + ["deficiencia", "indigena", "igualdade racial", "familia"],
    ),
    ("impostos", ["financas publicas", "orcamento", "tribut", "imposto", "fiscal"]),
    (
        "educacao",
        ["educacao", "ensino", "cultura", "esporte", "lazer", "religiao"]
        + ["ciencias sociais", "ciencias exatas"],
    ),
    (
        "ambiente",
        ["meio ambiente", "ambiental", "desenvolvimento sustentavel", "agricultura"]
        + ["pecuaria", "pesca", "extrativismo", "fundiari", "reforma agraria", "mineracao"],
    ),
    (
        "infraestrutura",
        ["viacao", "transporte", "mobilidade", "cidades", "urban", "energia", "recursos hidricos"]
        + ["comunicacoes", "telecomunica", "tecnologia", "saneamento", "habitacao"],
    ),
    (
        "economia",
        ["trabalho", "emprego", "economia", "industria", "comercio", "servicos", "consumidor"]
        + ["turismo", "relacoes internacionais", "financeir"],
    ),
    (
        "governo",
        ["administracao publica", "direito", "justica", "judiciario", "partidos", "eleic"]
        + ["processo legislativo", "atuacao parlamentar", "organizacao do estado", "servidor"],
    ),
]
_COMPILADAS = [
    (tema, re.compile("|".join(rf"\b{p}" for p in palavras))) for tema, palavras in _REGRAS
]


def _sem_acento(texto: str) -> str:
    return unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode().lower()


def tema_de(oficial: str) -> str | None:
    """O tema do site para uma classificação oficial, ou None."""
    texto = _sem_acento(oficial)
    for tema, padrao in _COMPILADAS:
        if padrao.search(texto):
            return tema
    return None


def mapear(oficiais: list[str]) -> list[str]:
    """Temas do site na ordem das classificações oficiais, sem repetir."""
    saida: list[str] = []
    for o in oficiais:
        tema = tema_de(o)
        if tema and tema not in saida:
            saida.append(tema)
    return saida


def da_camara(corpo: dict | list) -> list[str]:
    """Nomes dos temas em /proposicoes/{id}/temas, do mais relevante para o menos."""
    lista = corpo.get("dados", []) if isinstance(corpo, dict) else corpo
    ordenada = sorted(lista, key=lambda t: -(t.get("relevancia") or 0))
    return [t["tema"] for t in ordenada if t.get("tema")]


def do_senado(processo: dict) -> list[str]:
    """Hierarquias das classificações do /processo (formato conferido em novembro de 2026)."""
    return [
        c.get("descricaoHierarquia") or c.get("descricao") or ""
        for c in processo.get("classificacoes") or []
        if c.get("descricaoHierarquia") or c.get("descricao")
    ]
