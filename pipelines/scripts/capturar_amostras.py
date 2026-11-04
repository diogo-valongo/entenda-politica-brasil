"""Captura respostas reais das APIs para desenvolver e testar os coletores.

Roda no GitHub Actions (que alcança os domínios .leg.br) e grava cada resposta
em uma pasta, com um índice de status. Uso: python capturar_amostras.py SAIDA
"""

from __future__ import annotations

import csv
import io
import json
import os
import sys
import zipfile
from datetime import date, timedelta
from pathlib import Path

import httpx

from epb.http import Cliente

CAMARA = "https://dadosabertos.camara.leg.br/api/v2"
SENADO = "https://legis.senado.leg.br/dadosabertos"


def main(saida: Path) -> None:
    saida.mkdir(parents=True, exist_ok=True)
    indice: list[dict] = []
    hoje = date.today()

    def pegar(nome: str, url: str, params: dict | None = None):
        try:
            r = cliente.get(url, params=params)
            corpo = r.json()
            (saida / f"{nome}.json").write_text(
                json.dumps(corpo, ensure_ascii=False, indent=1), encoding="utf-8"
            )
            indice.append({"nome": nome, "url": str(r.url), "status": r.status_code})
            return corpo
        except (httpx.HTTPError, ValueError) as erro:
            indice.append({"nome": nome, "url": url, "erro": f"{type(erro).__name__}: {erro}"})
            return None

    with Cliente(tentativas=2) as cliente:
        inicio = (hoje - timedelta(days=45)).isoformat()
        vot = pegar(
            "camara_votacoes_plenario",
            f"{CAMARA}/votacoes",
            {
                "dataInicio": inicio,
                "dataFim": hoje.isoformat(),
                "idOrgao": 180,
                "ordem": "DESC",
                "ordenarPor": "dataHoraRegistro",
                "itens": 30,
            },
        )
        dados_vot = (vot or {}).get("dados", [])
        # Votações nominais trazem o placar na descrição ("Sim: 11; Não: 387").
        nominais = [v for v in dados_vot if "Sim:" in (v.get("descricao") or "")]
        for v in nominais[:3] + dados_vot[:1]:
            vid = v["id"]
            pegar(f"camara_votacao_{vid}", f"{CAMARA}/votacoes/{vid}")
            pegar(f"camara_votacao_{vid}_votos", f"{CAMARA}/votacoes/{vid}/votos")
            pegar(f"camara_votacao_{vid}_orientacoes", f"{CAMARA}/votacoes/{vid}/orientacoes")

        pecs = pegar(
            "camara_pecs",
            f"{CAMARA}/proposicoes",
            {
                "siglaTipo": "PEC",
                "dataApresentacaoInicio": "2023-02-01",
                "itens": 5,
                "ordem": "DESC",
                "ordenarPor": "id",
            },
        )
        for p in (pecs or {}).get("dados", [])[:2]:
            pid = p["id"]
            pegar(f"camara_proposicao_{pid}", f"{CAMARA}/proposicoes/{pid}")
            pegar(f"camara_proposicao_{pid}_autores", f"{CAMARA}/proposicoes/{pid}/autores")
            pegar(f"camara_proposicao_{pid}_tramitacoes", f"{CAMARA}/proposicoes/{pid}/tramitacoes")
            pegar(f"camara_proposicao_{pid}_votacoes", f"{CAMARA}/proposicoes/{pid}/votacoes")
            pegar(f"camara_proposicao_{pid}_temas", f"{CAMARA}/proposicoes/{pid}/temas")
        # Lista completa dos temas oficiais, para conferir a tradução em epb.temas.
        pegar("camara_referencias_temas", f"{CAMARA}/referencias/proposicoes/codTema")

        deps = pegar("camara_deputados_amostra", f"{CAMARA}/deputados", {"itens": 2})
        for d in (deps or {}).get("dados", [])[:1]:
            pegar(
                "camara_despesas_amostra",
                f"{CAMARA}/deputados/{d['id']}/despesas",
                {"ano": hoje.year, "itens": 5},
            )

        # Arquivos anuais em lote: guardam só o começo, para ver o formato.
        for arquivo in ("votacoes", "votacoesVotos", "votacoesOrientacoes", "votacoesProposicoes"):
            url = (
                "https://dadosabertos.camara.leg.br/arquivos/"
                f"{arquivo}/json/{arquivo}-{hoje.year}.json"
            )
            corpo = pegar(f"camara_lote_{arquivo}", url)
            if corpo is not None:
                lista = corpo.get("dados", corpo) if isinstance(corpo, dict) else corpo
                resumo = {"total": len(lista), "primeiros": lista[:5], "ultimos": lista[-3:]}
                (saida / f"camara_lote_{arquivo}.json").write_text(
                    json.dumps(resumo, ensure_ascii=False, indent=1), encoding="utf-8"
                )

        d1 = (hoje - timedelta(days=45)).strftime("%Y%m%d")
        d2 = hoje.strftime("%Y%m%d")
        pegar("senado_plenario_votacoes", f"{SENADO}/plenario/lista/votacao/{d1}/{d2}.json")
        periodo = pegar(
            "senado_votacao_periodo",
            f"{SENADO}/votacao.json",
            {"dataInicio": (hoje - timedelta(days=45)).isoformat(), "dataFim": hoje.isoformat()},
        )
        # Autoria das matérias do Senado: pelo processo (id da votação) e pela identificação.
        for item in (periodo or [])[:2]:
            if item.get("idProcesso"):
                pegar(
                    f"senado_processo_{item['idProcesso']}",
                    f"{SENADO}/processo/{item['idProcesso']}.json",
                )
            pegar(
                f"senado_processo_busca_{item.get('sigla')}_{item.get('numero')}_{item.get('ano')}",
                f"{SENADO}/processo.json",
                {"sigla": item.get("sigla"), "numero": item.get("numero"), "ano": item.get("ano")},
            )
        # Testa se o serviço aceita janelas maiores que a usada na coleta (60 dias).
        pegar(
            "senado_votacao_180dias",
            f"{SENADO}/votacao.json",
            {"dataInicio": (hoje - timedelta(days=180)).isoformat(), "dataFim": hoje.isoformat()},
        )
        pegar(
            "senado_pecs",
            f"{SENADO}/materia/pesquisa/lista.json",
            {"sigla": "PEC", "ano": hoje.year},
        )

        # Pauta do Plenário: eventos (sessões) da Câmara com a pauta de cada um, e agenda do Senado.
        eventos = pegar(
            "camara_eventos_plenario",
            f"{CAMARA}/eventos",
            {
                "idOrgao": 180,
                "dataInicio": (hoje - timedelta(days=7)).isoformat(),
                "dataFim": (hoje + timedelta(days=14)).isoformat(),
                "ordem": "ASC",
                "ordenarPor": "dataHoraInicio",
                "itens": 100,
            },
        )
        dados_ev = (eventos or {}).get("dados", [])
        deliberativas = [e for e in dados_ev if "Deliberativa" in (e.get("descricaoTipo") or "")]
        for e in deliberativas[-3:] or dados_ev[-2:]:
            pegar(f"camara_evento_{e['id']}", f"{CAMARA}/eventos/{e['id']}")
            pegar(f"camara_evento_{e['id']}_pauta", f"{CAMARA}/eventos/{e['id']}/pauta")
        pegar(
            "camara_orgao_180_eventos",
            f"{CAMARA}/orgaos/180/eventos",
            {"dataInicio": hoje.isoformat(), "dataFim": (hoje + timedelta(days=14)).isoformat()},
        )
        for nome, caminho in [
            ("senado_agenda_mes", f"plenario/agenda/mes/{hoje.strftime('%Y%m%d')}.json"),
            ("senado_agenda_dia", f"plenario/agenda/dia/{hoje.strftime('%Y%m%d')}.json"),
            (
                "senado_agenda_periodo",
                f"plenario/agenda/{(hoje - timedelta(days=7)).strftime('%Y%m%d')}/"
                f"{(hoje + timedelta(days=14)).strftime('%Y%m%d')}.json",
            ),
            ("senado_agenda_cn_mes", f"plenario/agenda/cn/{hoje.strftime('%Y%m%d')}.json"),
            ("senado_agenda_atual", "plenario/agenda/atual.json"),
        ]:
            pegar(nome, f"{SENADO}/{caminho}")
        for dias in range(0, 15):
            d = hoje + timedelta(days=dias)
            if d.weekday() == 1:  # primeira terça-feira: dia típico de sessão deliberativa
                pegar(
                    "senado_agenda_dia_terca",
                    f"{SENADO}/plenario/agenda/dia/{d.strftime('%Y%m%d')}.json",
                )
                break

        capturar_cotas(cliente, saida, indice, hoje.year)
        capturar_executivo(cliente, saida, indice)
        capturar_portal(cliente, saida, indice)
        capturar_ministros(cliente, saida, indice)
        capturar_tse(cliente, saida, indice)
        capturar_sancoes(cliente, saida, indice)
        pegar("camara_deputado_detalhe", f"{CAMARA}/deputados/204379")

    (saida / "indice.json").write_text(json.dumps(indice, ensure_ascii=False, indent=1))
    for item in indice:
        print(item)


def capturar_cotas(cliente: Cliente, saida: Path, indice: list[dict], ano: int) -> None:
    """Cota parlamentar (CEAP/CEAPS): arquivos grandes, guarda só formato e contagem."""

    def resumir(nome: str, url: str, registros: list) -> None:
        resumo = {"url": url, "total": len(registros), "primeiros": registros[:5]}
        (saida / f"{nome}.json").write_text(
            json.dumps(resumo, ensure_ascii=False, indent=1), encoding="utf-8"
        )

    def baixar(nome: str, url: str) -> bytes | None:
        try:
            r = cliente.get(url)
            indice.append(
                {
                    "nome": nome,
                    "url": url,
                    "status": r.status_code,
                    "bytes": len(r.content),
                    "tipo": r.headers.get("content-type"),
                }
            )
            return r.content
        except httpx.HTTPError as erro:
            indice.append({"nome": nome, "url": url, "erro": f"{type(erro).__name__}: {erro}"})
            return None

    url = f"https://www.camara.leg.br/cotas/Ano-{ano}.json.zip"
    conteudo = baixar("camara_ceap_zip", url)
    if conteudo:
        try:
            with zipfile.ZipFile(io.BytesIO(conteudo)) as z:
                nome = z.namelist()[0]
                dados = json.loads(z.read(nome))
            lista = dados.get("dados", dados) if isinstance(dados, dict) else dados
            resumir("camara_ceap", url, lista)
        except (zipfile.BadZipFile, ValueError, IndexError) as erro:
            indice.append({"nome": "camara_ceap", "erro": repr(erro)})

    # O CSV traz ideCadastro, o mesmo id da API de deputados (o JSON não traz).
    url = f"https://www.camara.leg.br/cotas/Ano-{ano}.csv.zip"
    conteudo = baixar("camara_ceap_csv_zip", url)
    if conteudo:
        try:
            with zipfile.ZipFile(io.BytesIO(conteudo)) as z:
                texto = z.read(z.namelist()[0]).decode("utf-8-sig")
            leitor = csv.DictReader(io.StringIO(texto), delimiter=";")
            linhas = list(leitor)
            deputados = [linha for linha in linhas if linha.get("cpf")]
            resumir("camara_ceap_csv", url, deputados[:5] + linhas[:2])
        except (zipfile.BadZipFile, ValueError, IndexError) as erro:
            indice.append({"nome": "camara_ceap_csv", "erro": repr(erro)})

    candidatos = {
        "senado_ceaps_api": f"https://adm.senado.gov.br/adm-dadosabertos/api/v1/senadores/despesas_ceaps/{ano}",
        "senado_ceaps_csv": f"https://www.senado.leg.br/transparencia/LAI/verba/despesa_ceaps_{ano}.csv",
        "senado_ceaps_csv_gov": f"https://www.senado.gov.br/transparencia/LAI/verba/despesa_ceaps_{ano}.csv",
    }
    for nome, url in candidatos.items():
        conteudo = baixar(nome, url)
        if not conteudo:
            continue
        try:
            resumir(nome, url, json.loads(conteudo))
        except ValueError:
            texto = conteudo.decode("latin-1")
            linhas = texto.splitlines()
            # O CSV do Senado tem uma linha de título antes do cabeçalho.
            inicio = 1 if linhas and "ULTIMA ATUALIZACAO" in linhas[0].upper() else 0
            leitor = csv.DictReader(io.StringIO("\n".join(linhas[inicio:])), delimiter=";")
            resumir(nome, url, [{"_titulo": linhas[0][:200]}] + list(leitor))


def capturar_executivo(cliente: Cliente, saida: Path, indice: list[dict]) -> None:
    """Candidatas a fonte oficial de presidente, vice e ministros."""
    url = (
        "https://estruturaorganizacional.dados.gov.br/doc/estrutura-organizacional/resumida"
        "?codigoPoder=1&codigoEsfera=1"
    )
    try:
        unidades = cliente.get(url).json()["unidades"]
        cauda = lambda v: (v or "").rsplit("/", 1)[-1]  # noqa: E731
        orgaos = [
            {
                "codigo": cauda(u["codigoUnidade"]),
                "pai": cauda(u["codigoUnidadePai"]),
                "tipo": cauda(u["codigoTipoUnidade"]),
                "natureza": cauda(u["codigoNaturezaJuridica"]),
                "categoria": cauda(u.get("codigoCategoriaUnidade")),
                "sigla": u.get("sigla"),
                "nome": u.get("nome"),
            }
            for u in unidades
            if cauda(u["codigoTipoUnidade"]) in ("orgao", "entidade")
        ]
        (saida / "executivo_siorg_orgaos.json").write_text(
            json.dumps(
                {"total_unidades": len(unidades), "orgaos": orgaos}, ensure_ascii=False, indent=0
            ),
            encoding="utf-8",
        )
        indice.append({"nome": "siorg_orgaos", "url": url, "orgaos": len(orgaos)})
    except (httpx.HTTPError, ValueError, KeyError) as erro:
        indice.append({"nome": "siorg_orgaos", "url": url, "erro": repr(erro)})

    candidatos = {
        "siorg_completa_pr": "https://estruturaorganizacional.dados.gov.br/doc/estrutura-organizacional/completa?codigoUnidade=26",
        "planalto_ministros": "https://www.gov.br/planalto/pt-br/conheca-a-presidencia/ministros",
        "planalto_composicao": "https://www.gov.br/planalto/pt-br/composicao",
        "govbr_orgaos": "https://www.gov.br/pt-br/orgaos-do-governo",
        # "Quem é quem": página exigida pela LAI em todo órgão, no mesmo caminho.
        **{
            f"quem_{sigla}": f"https://www.gov.br/{sigla}/pt-br/acesso-a-informacao/institucional/quem-e-quem"
            for sigla in ("saude", "fazenda", "mec", "casacivil", "mre", "planalto")
        },
        "quem_saude_api": "https://www.gov.br/saude/++api++/pt-br/acesso-a-informacao/institucional/quem-e-quem",
    }
    for nome, url in candidatos.items():
        try:
            r = cliente._http.get(url, headers={"Accept": "*/*"})
            tipo = r.headers.get("content-type", "")
            ext = "json" if "json" in tipo else "html"
            (saida / f"executivo_{nome}.{ext}").write_bytes(r.content[:2_000_000])
            indice.append(
                {
                    "nome": nome,
                    "url": str(r.url),
                    "status": r.status_code,
                    "tipo": tipo,
                    "bytes": len(r.content),
                }
            )
        except httpx.HTTPError as erro:
            indice.append({"nome": nome, "url": url, "erro": f"{type(erro).__name__}: {erro}"})


def capturar_portal(cliente: Cliente, saida: Path, indice: list[dict]) -> None:
    """API do Portal da Transparência: emendas parlamentares e sanções."""
    bruta = os.environ.get("PORTAL_TRANSPARENCIA_CHAVE") or ""
    chave = bruta.strip()
    if not chave:
        indice.append({"nome": "portal", "erro": "sem PORTAL_TRANSPARENCIA_CHAVE"})
        return
    # Diagnóstico sem expor a chave: tamanho e se havia espaço ou quebra de linha.
    indice.append(
        {
            "nome": "portal_chave",
            "tamanho": len(chave),
            "tinha_espacos": bruta != chave,
            "so_hex": all(c in "0123456789abcdefABCDEF" for c in chave),
        }
    )
    base = "https://api.portaldatransparencia.gov.br/api-de-dados"
    cabecalho = {"chave-api-dados": chave, "Accept": "application/json"}

    def pegar_portal(nome: str, caminho: str, params: dict | None = None):
        try:
            r = cliente._http.get(f"{base}{caminho}", params=params, headers=cabecalho)
            corpo = r.json() if "json" in r.headers.get("content-type", "") else r.text[:2000]
            (saida / f"portal_{nome}.json").write_text(
                json.dumps(corpo, ensure_ascii=False, indent=1), encoding="utf-8"
            )
            # A URL vai sem a chave, que segue só no cabeçalho.
            indice.append({"nome": f"portal_{nome}", "url": str(r.url), "status": r.status_code})
            return corpo if r.status_code == 200 else None
        except (httpx.HTTPError, ValueError) as erro:
            indice.append({"nome": f"portal_{nome}", "erro": f"{type(erro).__name__}: {erro}"})
            return None

    # Emendas parlamentares: formato da API e do arquivo de download, para escolher a fonte.
    for ano in (2025, 2024):
        lista = pegar_portal(f"emendas_{ano}_p1", "/emendas", {"ano": ano, "pagina": 1})
        if lista:
            indice.append({"nome": f"portal_emendas_{ano}", "itens_pagina": len(lista)})
    pegar_portal("emendas_autor", "/emendas", {"nomeAutor": "TABATA AMARAL", "pagina": 1})
    # Sanções: formato do CEIS e do CNEP, para ver como achar uma pessoa.
    pegar_portal("ceis_p1", "/ceis", {"pagina": 1})
    pegar_portal("cnep_p1", "/cnep", {"pagina": 1})
    capturar_download_emendas(cliente, saida, indice)


DOWNLOAD_EMENDAS = (
    "https://portaldatransparencia.gov.br/download-de-dados/emendas-parlamentares/UNICO"
)


def capturar_download_emendas(cliente: Cliente, saida: Path, indice: list[dict]) -> None:
    """Arquivo completo de emendas: guarda tamanho, colunas e algumas linhas de cada CSV."""
    try:
        r = cliente._http.get(DOWNLOAD_EMENDAS, follow_redirects=True, timeout=300)
    except httpx.HTTPError as erro:
        indice.append({"nome": "emendas_download", "erro": f"{type(erro).__name__}: {erro}"})
        return
    info: dict = {
        "url": str(r.url),
        "status": r.status_code,
        "tipo": r.headers.get("content-type"),
        "bytes": len(r.content),
    }
    if r.status_code == 200 and r.content[:2] == b"PK":
        arquivos = {}
        with zipfile.ZipFile(io.BytesIO(r.content)) as z:
            for nome in z.namelist():
                with z.open(nome) as f:
                    texto = io.TextIOWrapper(f, encoding="latin-1", newline="")
                    leitor = csv.reader(texto, delimiter=";")
                    linhas = [next(leitor, None) for _ in range(6)]
                    total = 6 + sum(1 for _ in leitor)
                arquivos[nome] = {
                    "bytes": z.getinfo(nome).file_size,
                    "linhas": total,
                    "amostra": linhas,
                }
        info["arquivos"] = arquivos
    else:
        info["inicio"] = r.text[:500]
    (saida / "emendas_download.json").write_text(
        json.dumps(info, ensure_ascii=False, indent=1), encoding="utf-8"
    )
    indice.append({"nome": "emendas_download"} | {k: info[k] for k in ("status", "bytes")})


def capturar_ministros(cliente: Cliente, saida: Path, indice: list[dict]) -> None:
    """Testa a leitura dos titulares nas páginas oficiais de todos os ministérios."""
    from epb.fontes import ministros, siorg

    try:
        orgaos, _ = siorg.coletar(cliente)
    except (httpx.HTTPError, ValueError, KeyError) as erro:
        indice.append({"nome": "ministros", "erro": repr(erro)})
        return
    sites = ministros.sites_govbr(ministros.pagina_html(cliente, ministros.URL_ORGAOS).text)
    resultado = []
    for o in orgaos:
        if o.tipo == "presidencia":
            continue
        linha: dict = {"sigla": o.sigla, "nome": o.nome}
        try:
            base = ministros.casar(o.nome, sites)
            linha["site"] = base
            if base:
                t = ministros.buscar_titular(cliente, o.codigo, base)
                linha["titular"] = t.como_dict() if t else None
                if not t:
                    # Guarda o começo do texto da página de composição para ajustar a regra.
                    r = ministros.pagina_html(cliente, base + "pt-br/composicao")
                    linha["status_composicao"] = r.status_code
                    linhas = ministros.linhas_de(r.text) if r.status_code == 200 else []
                    perto = [i for i, x in enumerate(linhas) if "inistr" in x]
                    linha["trechos"] = [linhas[max(0, i - 2) : i + 3] for i in perto[:4]]
        except (httpx.HTTPError, ValueError, KeyError) as erro:
            linha["erro"] = repr(erro)
        resultado.append(linha)
    achados = sum(1 for x in resultado if x.get("titular"))
    (saida / "executivo_titulares.json").write_text(
        json.dumps(resultado, ensure_ascii=False, indent=1), encoding="utf-8"
    )
    indice.append({"nome": "ministros", "orgaos": len(resultado), "com_titular": achados})


TSE = "https://cdn.tse.jus.br/estatistica/sead/odsele"


def _amostra_zip(conteudo: bytes, preferir: str = "BRASIL", filtro=None) -> dict:
    """Arquivos de um zip de CSVs e, do principal, cabeçalho, linhas e contagens."""
    info: dict = {"bytes": len(conteudo)}
    with zipfile.ZipFile(io.BytesIO(conteudo)) as z:
        nomes = z.namelist()
        info["arquivos"] = {n: z.getinfo(n).file_size for n in nomes}
        csvs = [n for n in nomes if n.lower().endswith((".csv", ".txt"))]
        if not csvs:
            return info
        principal = next((n for n in csvs if preferir in n.upper()), csvs[0])
        info["principal"] = principal
        with z.open(principal) as f:
            texto = io.TextIOWrapper(f, encoding="latin-1", newline="")
            leitor = csv.DictReader(texto, delimiter=";")
            info["colunas"] = leitor.fieldnames
            linhas, filtradas, contagens, total = [], [], {}, 0
            for linha in leitor:
                total += 1
                if len(linhas) < 3:
                    linhas.append(linha)
                if filtro and len(filtradas) < 6 and filtro(linha):
                    filtradas.append(linha)
                for col in ("DS_CARGO", "DS_SIT_TOT_TURNO", "ANO_ELEICAO", "NR_TURNO"):
                    if col in linha:
                        c = contagens.setdefault(col, {})
                        c[linha[col]] = c.get(linha[col], 0) + 1
                cpf = linha.get("NR_CPF_CANDIDATO")
                if cpf is not None:
                    tipo = "11 digitos" if len(cpf) == 11 and cpf.isdigit() else cpf[:6]
                    c = contagens.setdefault("cpf", {})
                    c[tipo] = c.get(tipo, 0) + 1
            info.update(total=total, primeiras=linhas, filtradas=filtradas, contagens=contagens)
    return info


def capturar_tse(cliente: Cliente, saida: Path, indice: list[dict]) -> None:
    """Candidaturas e bens declarados (TSE): formato, colunas e cobertura do CPF por ano."""

    def tabata(linha: dict) -> bool:
        return "TABATA" in (linha.get("NM_URNA_CANDIDATO") or linha.get("NM_CANDIDATO") or "")

    arquivos = {
        "consulta_cand_2022": (f"{TSE}/consulta_cand/consulta_cand_2022.zip", tabata),
        "consulta_cand_2024": (f"{TSE}/consulta_cand/consulta_cand_2024.zip", None),
        "consulta_cand_2018": (f"{TSE}/consulta_cand/consulta_cand_2018.zip", tabata),
        "consulta_cand_1998": (f"{TSE}/consulta_cand/consulta_cand_1998.zip", None),
        "consulta_cand_1994": (f"{TSE}/consulta_cand/consulta_cand_1994.zip", None),
        "bem_candidato_2022": (f"{TSE}/bem_candidato/bem_candidato_2022.zip", None),
        "bem_candidato_2006": (f"{TSE}/bem_candidato/bem_candidato_2006.zip", None),
    }
    for nome, (url, filtro) in arquivos.items():
        try:
            r = cliente._http.get(url, timeout=600, headers={"Accept": "*/*"})
            item = {"nome": f"tse_{nome}", "url": url, "status": r.status_code}
            if r.status_code == 200 and r.content[:2] == b"PK":
                info = _amostra_zip(r.content, filtro=filtro)
                (saida / f"tse_{nome}.json").write_text(
                    json.dumps(info, ensure_ascii=False, indent=1), encoding="utf-8"
                )
                item["bytes"] = len(r.content)
            else:
                item["inicio"] = r.text[:300]
            indice.append(item)
        except (httpx.HTTPError, zipfile.BadZipFile, ValueError) as erro:
            indice.append({"nome": f"tse_{nome}", "url": url, "erro": repr(erro)})


def capturar_sancoes(cliente: Cliente, saida: Path, indice: list[dict]) -> None:
    """Arquivos completos do CEIS e do CNEP, publicados por data no Portal da Transparência."""
    hoje = date.today()
    for lista in ("ceis", "cnep"):
        for dias in range(0, 6):
            dia = (hoje - timedelta(days=dias)).strftime("%Y%m%d")
            url = f"https://portaldatransparencia.gov.br/download-de-dados/{lista}/{dia}"
            try:
                r = cliente._http.get(url, timeout=300, headers={"Accept": "*/*"})
            except httpx.HTTPError as erro:
                indice.append({"nome": f"{lista}_download", "url": url, "erro": repr(erro)})
                continue
            item = {"nome": f"{lista}_download", "url": str(r.url), "status": r.status_code}
            indice.append(item)
            if r.status_code == 200 and r.content[:2] == b"PK":
                info = _amostra_zip(r.content)
                (saida / f"{lista}_download.json").write_text(
                    json.dumps(info, ensure_ascii=False, indent=1), encoding="utf-8"
                )
                break


if __name__ == "__main__":
    main(Path(sys.argv[1]))
