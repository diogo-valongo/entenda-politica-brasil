"""Deputados estaduais da Alerj, lidos das páginas do site da Assembleia.

A Alerj não tem API de dados abertos. A lista "Quem São" traz, para cada deputado da
legislatura atual, um bloco `controle_deputado` com foto, partido e o link do perfil
(/Deputados/PerfilDeputado/<id>?Legislatura=<n>). O perfil traz o e-mail e o telefone
do gabinete e a data de posse. As páginas são HTML em UTF-8.

Fonte: https://www.alerj.rj.gov.br/Deputados/QuemSao
"""

from __future__ import annotations

import re
from dataclasses import asdict, dataclass
from html import unescape
from urllib.parse import quote, urljoin

from epb.http import Cliente

BASE = "https://www.alerj.rj.gov.br"
URL_LISTA = BASE + "/Deputados/QuemSao"
URL_MESA = BASE + "/Alerj/MesaDiretora"
CADEIRAS = 70

# A classe ganha um sufixo em alguns blocos ("controle_deputado lider" para líderes de bancada).
_BLOCO = re.compile(r'<div class="controle_deputado([^"]*)">(.*?)<span>[^<]*</span>\s*</div>', re.S)
_PERFIL = re.compile(r'href="(/Deputados/PerfilDeputado/(\d+)\?Legislatura=(\d+))"')
_FOTO = re.compile(r'<img src="([^"]+)"')
_PARTIDO = re.compile(r'<div class="partido">\s*(.*?)\s*</div>', re.S)
_NOME = re.compile(r'<div class="nome">\s*<a[^>]*>(.*?)</a>', re.S)
_EMAIL = re.compile(r"[\w.+-]+@alerj\.rj\.gov\.br", re.I)
_TELEFONE = re.compile(r"\(\d{2}\)\s*\d{4,5}-\d{4}")
_POSSE = re.compile(r"Posse na ALERJ:\s*([^<-]+?)\s*-\s*Data\s*(\d{2}/\d{2}/\d{4})", re.I)
_TAGS = re.compile(r"<[^>]+>")


@dataclass
class Deputado:
    id: str
    nome: str
    partido: str | None
    url: str
    foto: str | None
    email: str | None = None
    telefone: str | None = None
    posse: str | None = None
    lider: bool = False

    def como_dict(self) -> dict:
        return asdict(self)


def _texto(html: str) -> str:
    return " ".join(unescape(_TAGS.sub(" ", html)).split())


def nome_proprio(nome: str) -> str:
    """ "ANDRE CORREA" vira "Andre Correa"; preposições ficam em minúsculas e siglas sem
    vogal ("MARINA DO MST") ficam em maiúsculas."""
    minusculas = {"da", "de", "do", "das", "dos", "e"}

    def palavra(p: str, i: int) -> str:
        if p in minusculas and i:
            return p
        if p.isalpha() and 2 <= len(p) <= 4 and not re.search(r"[aeiouáéíóúâêôãõà]", p):
            return p.upper()
        return p.capitalize()

    return " ".join(palavra(p, i) for i, p in enumerate(nome.strip().lower().split()))


def ler_lista(html: str) -> list[Deputado]:
    deputados: list[Deputado] = []
    vistos: set[str] = set()
    for classes, bloco in _BLOCO.findall(html):
        perfil = _PERFIL.search(bloco)
        nome = _NOME.search(bloco)
        if not perfil or not nome:
            continue
        caminho, ident, _legislatura = perfil.groups()
        if ident in vistos:
            continue
        vistos.add(ident)
        foto = _FOTO.search(bloco)
        partido = _PARTIDO.search(bloco)
        deputados.append(
            Deputado(
                id=ident,
                nome=nome_proprio(_texto(nome.group(1))),
                partido=(_texto(partido.group(1)) or None) if partido else None,
                url=urljoin(BASE, unescape(caminho)),
                # Há fotos com espaço no nome do arquivo.
                foto=quote(urljoin(BASE, unescape(foto.group(1))), safe=":/?=&%") if foto else None,
                lider="lider" in classes.split(),
            )
        )
    return deputados


def ler_perfil(html: str) -> dict:
    """E-mail, telefone e data de posse do perfil. Campos ausentes ficam None."""
    email = _EMAIL.search(html)
    telefone = _TELEFONE.search(html)
    posse = _POSSE.search(_texto(html))
    return {
        "email": email.group(0).lower() if email else None,
        "telefone": telefone.group(0) if telefone else None,
        "posse": posse.group(2) if posse else None,
    }


_PRESIDENTE = re.compile(
    r'href="/Deputados/PerfilDeputado/(\d+)".*?<h1>(.*?)</h1>\s*<h2>(.*?)</h2>', re.S
)
_MEMBRO_MESA = re.compile(
    r'<div class="controle_deputado[^"]*">.*?PerfilDeputado/(\d+)".*?'
    r'<div class="partido">(.*?)</div>\s*<div class="nome">(.*?)</div>\s*'
    r'<div class="nome[^"]*">(.*?)</div>',
    re.S,
)


def ler_mesa(html: str) -> list[dict]:
    """Mesa Diretora: o presidente vem num bloco de destaque; os outros, com o cargo no
    lugar onde a lista de deputados põe o partido."""
    inicio = html.find("DEPUTADOS ELEITOS")
    if inicio < 0:
        return []
    corpo = html[inicio:]
    mesa = []
    presidente = _PRESIDENTE.search(corpo.split('<div class="lista_deputados">', 1)[0])
    if presidente:
        ident, nome, partido = presidente.groups()
        mesa.append(
            {
                "cargo": "Presidente",
                "nome": nome_proprio(_texto(nome)),
                "partido": _texto(partido),
                "id": ident,
            }
        )
    for ident, cargo, nome, partido in _MEMBRO_MESA.findall(corpo):
        cargo = _texto(cargo).replace("°", "º").replace("VICE PRESIDENTE", "VICE-PRESIDENTE")
        mesa.append(
            {
                "cargo": cargo[0] + cargo[1:].lower(),
                "nome": nome_proprio(_texto(nome)),
                "partido": _texto(partido) or None,
                "id": ident,
            }
        )
    return mesa


def coletar_mesa(cliente: Cliente) -> list[dict]:
    resposta = cliente._http.get(URL_MESA, headers={"Accept": "text/html"})
    resposta.raise_for_status()
    return ler_mesa(resposta.text)


_NOTICIA = re.compile(
    r'<div class="data">\s*(.*?)\s*</div>\s*<h1><a href="(/Visualizar/Noticia/\d+)">(.*?)</a></h1>'
    r'(?:\s*<p class="resumo">(.*?)</p>)?',
    re.S,
)


def ler_noticias(html: str) -> list[dict]:
    """Manchetes da página inicial da Alerj. A pauta do Plenário da semana sai como notícia
    ("PAUTA DE PLENÁRIO | ..."); não há outra publicação da pauta em formato legível."""
    noticias = []
    for data, caminho, titulo, resumo in _NOTICIA.findall(html):
        titulo = _texto(titulo)
        dia = re.match(r"(\d{2})\.(\d{2})\.(\d{4})", data)
        noticias.append(
            {
                "data": f"{dia.group(3)}-{dia.group(2)}-{dia.group(1)}" if dia else None,
                "titulo": titulo,
                "resumo": _texto(resumo) or None,
                "url": urljoin(BASE, caminho),
                "pauta": titulo.upper().startswith("PAUTA"),
            }
        )
    return noticias


def coletar_noticias(cliente: Cliente) -> list[dict]:
    resposta = cliente._http.get(BASE + "/", headers={"Accept": "text/html"})
    resposta.raise_for_status()
    return ler_noticias(resposta.text)


def coletar(cliente: Cliente, perfis: bool = True) -> tuple[list[Deputado], list[str]]:
    """Lista da legislatura atual e, se pedido, o contato de cada um. Devolve as URLs lidas."""
    resposta = cliente._http.get(URL_LISTA, headers={"Accept": "text/html"})
    resposta.raise_for_status()
    deputados = ler_lista(resposta.text)
    urls = [str(resposta.url)]
    if perfis:
        for d in deputados:
            try:
                r = cliente._http.get(d.url, headers={"Accept": "text/html"})
                r.raise_for_status()
            except Exception:  # noqa: BLE001 - um perfil fora do ar não derruba a lista
                continue
            for campo, valor in ler_perfil(r.text).items():
                setattr(d, campo, valor)
    return deputados, urls


def verificar(deputados: list[Deputado]) -> list[str]:
    problemas = []
    # Licenças e posses de suplentes podem mudar o número por alguns dias, mas não muito.
    if not CADEIRAS - 5 <= len(deputados) <= CADEIRAS + 5:
        problemas.append(f"{len(deputados)} deputados na lista (esperado perto de {CADEIRAS})")
    sem_partido = [d.nome for d in deputados if not d.partido]
    if len(sem_partido) > 3:
        problemas.append(f"{len(sem_partido)} deputados sem partido: {sem_partido[:5]}")
    return problemas
