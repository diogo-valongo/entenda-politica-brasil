"""Titulares dos ministérios, lidos das páginas oficiais de cada órgão no gov.br.

Não há cadastro aberto de quem ocupa cada cargo. Cada ministério publica a sua
"Composição" ou "Quem é quem", com o nome do titular seguido do cargo
("MINISTRO(A) DE ESTADO DA SAÚDE"). O endereço do site vem do SIORG. Só entra o
nome encontrado junto do cargo, com o link da página de onde foi lido.
"""

from __future__ import annotations

import re
from dataclasses import asdict, dataclass
from html.parser import HTMLParser

import httpx

from epb.http import Cliente

URL_COMPLETA = (
    "https://estruturaorganizacional.dados.gov.br/doc/estrutura-organizacional/completa"
    "?codigoUnidade={codigo}"
)
CAMINHOS = (
    "pt-br/composicao",
    "pt-br/composicao/quem-e-quem",
    "pt-br/composicao/ministro",
    "pt-br/composicao/ministra",
    "pt-br/acesso-a-informacao/institucional/quem-e-quem",
    "pt-br/acesso-a-informacao/institucional/quem-e-quem-1",
)
_CARGO = re.compile(r"^\s*ministr[oa](?:\s*\(a\))?\s+de\s+estado\b", re.IGNORECASE)
_CARGO_INTERINO = re.compile(r"interin[oa]|substitut[oa]", re.IGNORECASE)
_NOME = re.compile(r"^[A-ZÀ-Ý][A-Za-zÀ-ÿ'.\- ]{4,80}$")
_NAO_NOME = re.compile(
    r"minist|secretari|gabinete|assessor|chefe|diretor|composi|quem|agenda|currículo|biografia",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class Titular:
    codigo_orgao: str
    nome: str
    cargo: str
    url: str

    def como_dict(self) -> dict:
        return asdict(self)


class _Texto(HTMLParser):
    """Linhas de texto visível, sem scripts, estilos e menus."""

    IGNORAR = {"script", "style", "nav", "header", "footer", "noscript"}

    def __init__(self) -> None:
        super().__init__()
        self.linhas: list[str] = []
        self._pular = 0

    def handle_starttag(self, tag, attrs):
        if tag in self.IGNORAR:
            self._pular += 1

    def handle_endtag(self, tag):
        if tag in self.IGNORAR and self._pular:
            self._pular -= 1

    def handle_data(self, data):
        if not self._pular:
            texto = " ".join(data.split())
            if texto:
                self.linhas.append(texto)


def linhas_de(html: str) -> list[str]:
    p = _Texto()
    p.feed(html)
    return p.linhas


def _e_nome(linha: str) -> bool:
    return bool(_NOME.match(linha)) and not _NAO_NOME.search(linha) and len(linha.split()) >= 2


def extrair_titular(html: str) -> tuple[str, str] | None:
    """Acha o cargo de ministro de Estado e o nome logo antes ou logo depois dele."""
    linhas = linhas_de(html)
    for i, linha in enumerate(linhas):
        if not _CARGO.match(linha) or _CARGO_INTERINO.search(linha):
            continue
        # Cargo e nome na mesma linha: "Ministra de Estado da Cultura: Fulana de Tal".
        if ":" in linha:
            depois = linha.split(":", 1)[1].strip()
            if _e_nome(depois):
                return depois, linha.split(":", 1)[0].strip()
        for vizinha in (
            linhas[i - 1] if i > 0 else "",
            linhas[i + 1] if i + 1 < len(linhas) else "",
        ):
            if _e_nome(vizinha):
                return vizinha, linha
    return None


def site_do_orgao(cliente: Cliente, codigo: str) -> str | None:
    """Endereço do site institucional, conforme o cadastro do órgão no SIORG."""
    r = cliente.get(URL_COMPLETA.format(codigo=codigo))
    for unidade in r.json().get("unidades", []):
        if unidade.get("codigoUnidade", "").rstrip("/").endswith(f"/{codigo}"):
            for contato in unidade.get("contato") or []:
                for site in contato.get("site") or []:
                    endereco = (site.get("site") or "").strip()
                    if endereco:
                        return endereco if endereco.startswith("http") else f"https://{endereco}"
    return None


def base_govbr(site: str) -> str | None:
    """https://www.gov.br/saude/pt-br/... vira https://www.gov.br/saude/."""
    m = re.match(r"https?://(?:www\.)?gov\.br/([^/]+)", site)
    return f"https://www.gov.br/{m.group(1)}/" if m else None


def buscar_titular(cliente: Cliente, codigo: str, base: str) -> Titular | None:
    for caminho in CAMINHOS:
        url = base + caminho
        try:
            r = cliente._http.get(url, headers={"Accept": "text/html"})
        except httpx.HTTPError:
            continue
        # Páginas que pedem login redirecionam para require_login.
        if r.status_code != 200 or "require_login" in str(r.url):
            continue
        achado = extrair_titular(r.text)
        if achado:
            nome, cargo = achado
            return Titular(codigo_orgao=codigo, nome=nome, cargo=cargo, url=str(r.url))
    return None
