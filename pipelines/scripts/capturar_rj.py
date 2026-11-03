"""Captura páginas reais das fontes do estado do Rio de Janeiro.

Alerj, governo do estado, portais de transparência e TSE (eleições 2022 e 2026 no
RJ). Roda no GitHub Actions, que alcança os domínios .rj.gov.br, e grava cada
resposta numa pasta, com um índice de status e a lista de links de cada página.
Uso: python capturar_rj.py SAIDA
"""

from __future__ import annotations

import csv
import io
import json
import re
import sys
import zipfile
from collections import Counter
from html import unescape
from pathlib import Path
from urllib.parse import urljoin

import httpx

from epb.http import USER_AGENT

TSE = "https://cdn.tse.jus.br/estatistica/sead/odsele"

PAGINAS = {
    # Alerj
    "alerj_inicio": "https://www.alerj.rj.gov.br/",
    "alerj_deputados": "https://www.alerj.rj.gov.br/Deputados",
    "alerj_quem_sao": "https://www.alerj.rj.gov.br/Deputados/QuemSao",
    "alerj_mesa": "https://www.alerj.rj.gov.br/MesaDiretora",
    "alerj_comissoes": "https://www.alerj.rj.gov.br/Comissoes",
    "alerj_transparencia": "https://www.alerj.rj.gov.br/Transparencia",
    "alerj_dados_abertos": "https://www.alerj.rj.gov.br/DadosAbertos",
    "alerj_ordem_dia": "https://www.alerj.rj.gov.br/OrdemDoDia",
    "alerj_robots": "https://www.alerj.rj.gov.br/robots.txt",
    "alerj_sitemap": "https://www.alerj.rj.gov.br/sitemap.xml",
    "alerj_dadosabertos_sub": "https://dadosabertos.alerj.rj.gov.br/",
    "alerj_scpro": "http://alerjln1.alerj.rj.gov.br/scpro2327.nsf/",
    "alerj_scpro_leis": "http://alerjln1.alerj.rj.gov.br/scpro2327.nsf/Internet/LeiInt?OpenForm",
    "alerj_scpro_view": "http://alerjln1.alerj.rj.gov.br/scpro2327.nsf/LeiInt?OpenView",
    "alerj_ordem_lotus": "http://alerjln1.alerj.rj.gov.br/ordemdia.nsf/",
    "alerj_contlei": "http://alerjln1.alerj.rj.gov.br/contlei.nsf/",
    # Governo do estado
    "gov_inicio": "https://www.rj.gov.br/",
    "gov_secretarias": "https://www.rj.gov.br/secretarias",
    "gov_governo": "https://www.rj.gov.br/governo",
    "gov_governador": "https://www.rj.gov.br/governador",
    "gov_sitemap": "https://www.rj.gov.br/sitemap.xml",
    "gov_casacivil": "https://www.rj.gov.br/casacivil",
    "gov_ioerj": "https://www.ioerj.com.br/",
    # Transparência
    "transp_portal": "https://www.transparencia.rj.gov.br/",
    "transp_cge": "https://www.cge.rj.gov.br/",
    "transp_dados_abertos": "https://www.dadosabertos.rj.gov.br/",
    "transp_dados": "https://dados.rj.gov.br/",
    "transp_fazenda": "https://www.fazenda.rj.gov.br/",
    "transp_tce": "https://www.tcerj.tc.br/",
    "transp_tce_dados": "https://dados.tcerj.tc.br/",
    "transp_tce_api": "https://dados.tcerj.tc.br/api/v1/docs",
    "transp_mprj": "https://www.mprj.mp.br/",
    "transp_tjrj": "https://www.tjrj.jus.br/",
    "transp_tre": "https://www.tre-rj.jus.br/",
    "transp_ouvidoria": "https://www.ouvidoria.rj.gov.br/",
    "transp_fala_br": "https://falabr.cgu.gov.br/",
}

LINK = re.compile(r"<a\b[^>]*href=[\"']([^\"'#]+)[\"'][^>]*>(.*?)</a>", re.I | re.S)
TAGS = re.compile(r"<[^>]+>")


def links(html: str, base: str) -> list[dict]:
    vistos: set[str] = set()
    saida = []
    for href, texto in LINK.findall(html):
        url = urljoin(base, unescape(href.strip()))
        if url in vistos:
            continue
        vistos.add(url)
        saida.append({"url": url, "texto": " ".join(unescape(TAGS.sub(" ", texto)).split())[:120]})
    return saida


def main(saida: Path) -> None:
    saida.mkdir(parents=True, exist_ok=True)
    indice: list[dict] = []
    http = httpx.Client(
        headers={"User-Agent": USER_AGENT, "Accept": "text/html,application/json,*/*"},
        timeout=40.0,
        follow_redirects=True,
    )

    def baixar(nome: str, url: str, guardar_links: bool = True) -> str | None:
        try:
            r = http.get(url)
        except httpx.HTTPError as erro:
            indice.append({"nome": nome, "url": url, "erro": f"{type(erro).__name__}: {erro}"})
            return None
        tipo = r.headers.get("content-type", "")
        ext = "json" if "json" in tipo else "xml" if "xml" in tipo else "html"
        (saida / f"{nome}.{ext}").write_bytes(r.content[:3_000_000])
        texto = r.text
        item = {"nome": nome, "url": str(r.url), "status": r.status_code, "tipo": tipo,
                "bytes": len(r.content)}
        if guardar_links and ext == "html":
            ls = links(texto, str(r.url))
            item["links"] = len(ls)
            (saida / f"{nome}.links.json").write_text(
                json.dumps(ls, ensure_ascii=False, indent=0), encoding="utf-8"
            )
        indice.append(item)
        return texto if r.status_code == 200 else None

    paginas = {nome: baixar(nome, url) for nome, url in PAGINAS.items()}

    # Segue alguns links promissores achados nas páginas, para ver os perfis e as listas.
    pistas = re.compile(
        r"deputad|perfil|parlamentar|secretari|governador|projeto|proposi|ordem|pauta|"
        r"dados.?abertos|transpar|lista|composi",
        re.I,
    )
    seguidos = 0
    for nome, html in paginas.items():
        if not html or seguidos >= 60:
            continue
        for link in links(html, PAGINAS[nome])[:400]:
            alvo = link["url"]
            if not alvo.startswith("http") or not pistas.search(alvo + " " + link["texto"]):
                continue
            if any(alvo == i.get("url") for i in indice):
                continue
            seguidos += 1
            baixar(f"seg_{seguidos:02d}_{nome}", alvo)
            if seguidos >= 60 or sum(1 for i in indice if i["nome"].endswith(nome)) > 6:
                break

    capturar_tse(http, saida, indice)
    (saida / "indice.json").write_text(json.dumps(indice, ensure_ascii=False, indent=1))
    for item in indice:
        print({k: v for k, v in item.items() if k != "links"})


def capturar_tse(http: httpx.Client, saida: Path, indice: list[dict]) -> None:
    """Candidaturas do RJ em 2022 e 2026: colunas, resultados e quem foi eleito."""
    cargos = {"GOVERNADOR", "VICE-GOVERNADOR", "SENADOR", "DEPUTADO ESTADUAL", "DEPUTADO FEDERAL"}
    for ano in (2026, 2022):
        url = f"{TSE}/consulta_cand/consulta_cand_{ano}.zip"
        try:
            r = http.get(url, timeout=600)
        except httpx.HTTPError as erro:
            indice.append({"nome": f"tse_{ano}", "url": url, "erro": repr(erro)})
            continue
        item = {"nome": f"tse_{ano}", "url": url, "status": r.status_code, "bytes": len(r.content)}
        if r.status_code != 200 or r.content[:2] != b"PK":
            item["inicio"] = r.text[:300]
            indice.append(item)
            continue
        with zipfile.ZipFile(io.BytesIO(r.content)) as z:
            nomes = z.namelist()
            item["arquivos"] = nomes
            alvo = next((n for n in nomes if n.endswith("_RJ.csv")), None)
            if not alvo:
                indice.append(item)
                continue
            texto = z.read(alvo).decode("latin-1")
        linhas = list(csv.DictReader(io.StringIO(texto), delimiter=";"))
        item["linhas_rj"] = len(linhas)
        rel = [l for l in linhas if l.get("DS_CARGO", "").upper() in cargos]
        resultados = Counter((l["DS_CARGO"], l.get("NR_TURNO"), l.get("DS_SIT_TOT_TURNO")) for l in rel)
        eleitos = [
            {k: l.get(k) for k in (
                "NR_TURNO", "DS_CARGO", "NM_URNA_CANDIDATO", "NM_CANDIDATO", "SG_PARTIDO",
                "NR_CANDIDATO", "DS_SIT_TOT_TURNO", "SQ_CANDIDATO", "NR_TITULO_ELEITORAL_CANDIDATO",
                "DT_NASCIMENTO", "DS_SITUACAO_CANDIDATURA", "DS_DETALHE_SITUACAO_CAND",
            )}
            for l in rel
            if (l.get("DS_SIT_TOT_TURNO") or "").upper().startswith(("ELEITO", "2º TURNO", "SEGUNDO"))
            or l["DS_CARGO"].upper() in ("GOVERNADOR", "VICE-GOVERNADOR")
        ]
        (saida / f"tse_{ano}_rj.json").write_text(
            json.dumps(
                {
                    "colunas": list(linhas[0].keys()) if linhas else [],
                    "primeira": linhas[0] if linhas else None,
                    "resultados": [
                        {"cargo": c, "turno": t, "resultado": s, "n": n}
                        for (c, t, s), n in sorted(resultados.items(), key=str)
                    ],
                    "eleitos_e_governo": eleitos,
                },
                ensure_ascii=False,
                indent=1,
            ),
            encoding="utf-8",
        )
        indice.append(item)


if __name__ == "__main__":
    main(Path(sys.argv[1]))
