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
    # Alerj: páginas confirmadas na primeira captura e as que faltavam
    "alerj_quem_sao": "https://www.alerj.rj.gov.br/Deputados/QuemSao",
    "alerj_mesa": "https://www.alerj.rj.gov.br/Alerj/MesaDiretora",
    "alerj_como_funciona": "https://www.alerj.rj.gov.br/Alerj/ComoFunciona",
    "alerj_noticias": "https://www.alerj.rj.gov.br/Comunicacao/SalaDeImprensa/Noticias",
    "alerj_linha_direta": "https://www.alerj.rj.gov.br/Deputados/LinhaDireta",
    "alerj_disques": "https://www.alerj.rj.gov.br/Contatos/Disques",
    "alerj_alo": "https://www.aloalerj.rj.gov.br/",
    "alerj_transp_faq": "https://transparencia.alerj.rj.gov.br/faq",
    "alerj_transp_formulario": "https://transparencia.alerj.rj.gov.br/section/report/88",
    "alerj_transp_acompanhar": "https://transparencia.alerj.rj.gov.br/section/report/57",
    "alerj_transp_subsidio": "https://transparencia.alerj.rj.gov.br/section/report/62",
    "alerj_transp_presenca": "https://transparencia.alerj.rj.gov.br/section/report/17",
    "alerj_transp_emendas": "https://transparencia.alerj.rj.gov.br/section/report/121",
    "alerj_leis_200": "http://alerjln1.alerj.rj.gov.br/scpro2327.nsf/Internet/LeiInt?OpenForm&Start=1&Count=200",
    "alerj_leis_menu": "http://alerjln1.alerj.rj.gov.br/scpro2327.nsf/a7b8ab02532459560325669f004af417?OpenNavigator",
    "alerj_projeto": "http://alerjln1.alerj.rj.gov.br/scpro2327.nsf/18c1dd68f96be3e7832566ec0018d833/dee73a8fb27b7c6f03258e9f00736bf6?OpenDocument",
    "alerj_ordem_dia": "http://www2.alerj.rj.gov.br/ordemdodia/Default.aspx",
    "alerj_ordem_busca": "http://www3.alerj.rj.gov.br/lotus_notes/default.asp?id=59",
    "alerj_cpi": "http://www3.alerj.rj.gov.br/lotus_notes/default.asp?id=62",
    # Governo do estado: na primeira captura o https://www.rj.gov.br recusou a conexão
    "gov_http": "http://www.rj.gov.br/",
    "gov_sem_www": "https://rj.gov.br/",
    "gov_transparencia": "https://www.rj.gov.br/transparencia/",
    "gov_casacivil": "https://www.casacivil.rj.gov.br/",
    "gov_ouvidoria": "https://ouvidoria.rj.gov.br/",
    "gov_ouvidoria_geral": "https://www.ouvidoriageral.rj.gov.br/",
    "gov_esic": "https://www.esic.rj.gov.br/",
    "gov_esic2": "https://esic.rj.gov.br/",
    "gov_transp_portal": "https://transparencia.rj.gov.br/",
    "gov_transp_http": "http://www.transparencia.rj.gov.br/",
    "gov_cge": "https://cge.rj.gov.br/",
    "gov_ioerj_do": "http://www.ioerj.com.br/portal/modules/content/index.php?id=21",
    # Controle e Justiça
    "tce_inicio": "https://tcerj.tc.br/",
    "tce_transparencia": "https://www.tcerj.tc.br/portalnovo/pagina/portal-da-transparencia-tce-rj",
    "tce_ouvidoria": "https://www.tcerj.tc.br/portalnovo/pagina/ouvidoria",
    "tce_openapi": "https://dados.tcerj.tc.br/api/v1/openapi.json",
    "mprj_ouvidoria": "https://www.mprj.mp.br/comunicacao/ouvidoria",
    "mprj_lai": "https://www.mprj.mp.br/comunicacao/ouvidoria/lei-de-acesso-a-informacao",
    "mprj_sic": "https://www.mprj.mp.br/transparencia/servicos-de-informacao-ao-cidadao",
    "mprj_transparencia": "http://transparencia.mprj.mp.br/",
    "tjrj_inicio": "https://www.tjrj.jus.br/",
    "tjrj_transparencia": "http://www.tjrj.jus.br/transparencia/",
    "tjrj_ouvidoria": "https://www.tjrj.jus.br/web/guest/ouvidoria",
    "dpge_inicio": "https://defensoria.rj.def.br/",
    "dpge_ouvidoria": "https://defensoria.rj.def.br/ouvidoria",
    "tre_inicio": "https://www.tre-rj.jus.br/",
    "stf_inicio": "https://portal.stf.jus.br/",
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
        item = {
            "nome": nome,
            "url": str(r.url),
            "status": r.status_code,
            "tipo": tipo,
            "bytes": len(r.content),
        }
        if guardar_links and ext == "html":
            ls = links(texto, str(r.url))
            item["links"] = len(ls)
            (saida / f"{nome}.links.json").write_text(
                json.dumps(ls, ensure_ascii=False, indent=0), encoding="utf-8"
            )
        indice.append(item)
        return texto if r.status_code == 200 else None

    paginas = {nome: baixar(nome, url) for nome, url in PAGINAS.items()}

    # Notícias de pauta do Plenário e as outras visões do sistema de projetos.
    seguidos = 0
    for nome in ("alerj_noticias", "alerj_leis_menu", "alerj_cpi", "alerj_ordem_busca"):
        html = paginas.get(nome)
        if not html:
            continue
        for link in links(html, PAGINAS[nome]):
            alvo, texto = link["url"], link["texto"]
            if not alvo.startswith("http") or seguidos >= 25:
                continue
            if nome == "alerj_noticias" and not re.search(r"pauta|plen", texto, re.I):
                continue
            if nome == "alerj_leis_menu" and "nsf" not in alvo:
                continue
            seguidos += 1
            baixar(f"seg_{seguidos:02d}_{nome}", alvo)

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
        rel = [x for x in linhas if x.get("DS_CARGO", "").upper() in cargos]
        resultados = Counter(
            (linha["DS_CARGO"], linha.get("NR_TURNO"), linha.get("DS_SIT_TOT_TURNO"))
            for linha in rel
        )
        eleitos = [
            {
                k: linha.get(k)
                for k in (
                    "NR_TURNO",
                    "DS_CARGO",
                    "NM_URNA_CANDIDATO",
                    "NM_CANDIDATO",
                    "SG_PARTIDO",
                    "NR_CANDIDATO",
                    "DS_SIT_TOT_TURNO",
                    "SQ_CANDIDATO",
                    "NR_TITULO_ELEITORAL_CANDIDATO",
                    "DT_NASCIMENTO",
                    "DS_SITUACAO_CANDIDATURA",
                    "DS_DETALHE_SITUACAO_CAND",
                )
            }
            for linha in rel
            if (linha.get("DS_SIT_TOT_TURNO") or "")
            .upper()
            .startswith(("ELEITO", "2º TURNO", "SEGUNDO"))
            or linha["DS_CARGO"].upper() in ("GOVERNADOR", "VICE-GOVERNADOR")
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
