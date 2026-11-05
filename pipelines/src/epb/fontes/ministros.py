"""Titulares dos ministérios, lidos das páginas oficiais de cada órgão no gov.br.

Não há cadastro aberto de quem ocupa cada cargo. Cada ministério publica a sua
"Composição" ou "Quem é quem", com o nome do titular seguido do cargo
("MINISTRO(A) DE ESTADO DA SAÚDE"). O endereço de cada site vem da lista oficial
de órgãos do gov.br. Só entra o nome encontrado junto do cargo, com o link da
página de onde foi lido.
"""

from __future__ import annotations

import html as html_lib
import re
import unicodedata
from dataclasses import asdict, dataclass
from html.parser import HTMLParser

import httpx

from epb.http import Cliente

URL_ORGAOS = "https://www.gov.br/pt-br/orgaos-do-governo"
CAMINHOS = (
    "pt-br/composicao",
    "pt-br/composicao/quem-e-quem",
    "pt-br/composicao/ministro",
    "pt-br/composicao/ministra",
    "pt-br/acesso-a-informacao/institucional/quem-e-quem",
    "pt-br/acesso-a-informacao/institucional/quem-e-quem-1",
)
# "MINISTRO(A) DE ESTADO DA SAÚDE", "MINISTRO (A) DO DESENVOLVIMENTO...", "Ministra-Chefe da
# Casa Civil", "Advogado-Geral da União". Linhas como "Gabinete do Ministro" não começam assim.
_CARGO = re.compile(
    r"^\s*(?:ministr[oa](?:\s*\(a\))?(?:\s*-\s*chefe)?\s+(?:de\s+estado\b|d[oa]s?\s)"
    r"|advogad[oa](?:\s*\(a\))?\s*-\s*geral\s+da\s+uni)",
    re.IGNORECASE,
)
_CARGO_INTERINO = re.compile(r"interin[oa]|substitut[oa]", re.IGNORECASE)
_NOME = re.compile(r"^[A-ZÀ-Ý][A-Za-zÀ-ÿ'.\- ]{4,80}$")
_NAO_NOME = re.compile(
    r"minist|secretari|gabinete|assessor|chefe|diretor|composi|quem|agenda|currículo|biografia"
    r"|perfil|profissional|visualizar|\bpdf\b|acesse|saiba|leia",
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


_PARTICULAS = {"da", "de", "do", "das", "dos", "e"}


_TRATAMENTO = re.compile(r"^(?:embaixador|embaixadora|general|almirante|dr|dra)\.?\s+", re.I)


def capitalizar(nome: str) -> str:
    """'MARGARETH MENEZES DA PURIFICAÇÃO' vira 'Margareth Menezes da Purificação'."""
    nome = _TRATAMENTO.sub("", nome)
    palavras = nome.title().split() if nome.isupper() else nome.split()
    return " ".join(
        p.lower() if i and p.lower() in _PARTICULAS else p for i, p in enumerate(palavras)
    )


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
                return capitalizar(depois), linha.split(":", 1)[0].strip()
        for vizinha in (
            linhas[i - 1] if i > 0 else "",
            linhas[i + 1] if i + 1 < len(linhas) else "",
        ):
            if _e_nome(vizinha):
                return capitalizar(vizinha), linha
    return None


_LINK = re.compile(
    r'<a[^>]+href="(https?://(?:www\.)?gov\.br/[^"]+)"[^>]*>\s*([^<]{3,150}?)\s*</a>'
)
_VAZIAS = {"a", "o", "e", "da", "do", "das", "dos", "de", "republica", "presidencia"}


def _palavras(nome: str) -> frozenset[str]:
    sem_acento = unicodedata.normalize("NFD", nome.lower())
    sem_acento = "".join(c for c in sem_acento if unicodedata.category(c) != "Mn")
    return frozenset(re.findall(r"[a-z]+", sem_acento)) - _VAZIAS


def sites_govbr(pagina: str) -> dict[str, str]:
    """Nome do órgão -> endereço base no gov.br, a partir da lista oficial de órgãos."""
    sites = {}
    for url, nome in _LINK.findall(pagina):
        base = base_govbr(url)
        if base:
            sites[html_lib.unescape(nome).strip()] = base
    return sites


def casar(nome: str, sites: dict[str, str]) -> str | None:
    """Endereço do órgão cujo nome tem mais palavras em comum (pelo menos 80%)."""
    alvo = _palavras(nome)
    melhor, nota = None, 0.0
    for candidato, base in sites.items():
        outras = _palavras(candidato)
        if not alvo or not outras:
            continue
        jaccard = len(alvo & outras) / len(alvo | outras)
        if jaccard > nota:
            melhor, nota = base, jaccard
    return melhor if nota >= 0.8 else None


def base_govbr(site: str) -> str | None:
    """https://www.gov.br/saude/pt-br/... vira https://www.gov.br/saude/."""
    m = re.match(r"https?://(?:www\.)?gov\.br/([^/]+)", site)
    return f"https://www.gov.br/{m.group(1)}/" if m else None


def pagina_html(cliente: Cliente, url: str) -> httpx.Response:
    # O gov.br responde 404 em JSON quando o pedido aceita só JSON (padrão do Cliente).
    return cliente._http.get(url, headers={"Accept": "text/html,application/xhtml+xml"})


_HREF = re.compile(r'href="([^"#?]+)"')
_SUBPAGINA = re.compile(r"ministr|quem-e-quem|composicao", re.IGNORECASE)
# Galerias e históricos listam ex-ministros.
_NAO_SUBPAGINA = re.compile(
    r"galeria|ex-ministr|historic|agenda-d[oa]-|noticia|assunto|discurso|central-de-conteudo", re.I
)
MAX_PAGINAS = 12


def subpaginas(html: str, base: str) -> list[str]:
    """Links do mesmo site que levam à composição, com os que citam o ministro primeiro."""
    vistos: dict[str, None] = {}
    for href in _HREF.findall(html):
        url = html_lib.unescape(href).replace("http://", "https://").rstrip("/")
        url = url.replace("https://gov.br/", "https://www.gov.br/")
        if not url.startswith(base) or not _SUBPAGINA.search(url[len(base) :]):
            continue
        if _NAO_SUBPAGINA.search(url) or re.search(r"\.(pdf|jpe?g|png|docx?)$", url, re.I):
            continue
        vistos.setdefault(url)
    return sorted(vistos, key=_prioridade)


def _cita_ministro(url: str) -> bool:
    """Página do ministro ou do gabinete dele ("/gm/", "gabinete-do-ministro")."""
    return bool(re.search(r"ministr|/gm(?:/|$)", url.split("/pt-br/", 1)[-1], re.IGNORECASE))


def _prioridade(url: str) -> int:
    return 0 if _cita_ministro(url) else 1 if "quem" in url.lower() else 2


def _baixar(cliente: Cliente, url: str) -> httpx.Response | None:
    # Alguns sites (MEC, MJ) demoram ou derrubam a conexão de vez em quando.
    for _ in range(2):
        try:
            return pagina_html(cliente, url)
        except httpx.HTTPError:
            continue
    return None


def buscar_titular(cliente: Cliente, codigo: str, base: str) -> Titular | None:
    """Tenta os caminhos de costume e segue os links de composição que eles trazem."""
    fila = [base + c for c in CAMINHOS]
    vistas: set[str] = set()
    while fila and len(vistas) < MAX_PAGINAS:
        url = fila.pop(0).rstrip("/")
        if url in vistas:
            continue
        vistas.add(url)
        r = _baixar(cliente, url)
        # Páginas que pedem login redirecionam para require_login.
        if r is None or r.status_code != 200 or "require_login" in str(r.url):
            continue
        achado = extrair_titular(r.text)
        if achado:
            nome, cargo = achado
            return Titular(codigo_orgao=codigo, nome=nome, cargo=cargo, url=str(r.url))
        novas = [u for u in subpaginas(r.text, base) if u not in vistas]
        # As que citam o ministro passam na frente dos caminhos de costume.
        fila = (
            [u for u in novas if _prioridade(u) == 0]
            + fila
            + sorted((u for u in novas if _prioridade(u) > 0), key=_prioridade)
        )
    return None


def coletar_titulares(
    cliente: Cliente, orgaos: list, sites: dict[str, str] | None = None
) -> dict[str, Titular]:
    """Titular de cada órgão (fora a Presidência) cujo site e página de composição se acham.

    Um órgão sem titular encontrado fica de fora: o site mostra só o que leu na fonte.
    """
    if sites is None:
        sites = sites_govbr(pagina_html(cliente, URL_ORGAOS).text)
    titulares = {}
    for o in orgaos:
        if o.tipo == "presidencia":
            continue
        base = casar(o.nome, sites)
        t = buscar_titular(cliente, o.codigo, base) if base else None
        if t:
            titulares[o.codigo] = t
    return titulares
