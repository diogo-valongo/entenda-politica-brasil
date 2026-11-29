"""Linha de comando dos coletores.

epb coletar camara --bruto dados/bruto --saida dados/normalizado
epb coletar senado --db "$DATABASE_URL"
epb migrar --db "$DATABASE_URL"
epb coletar-votacoes --desde 2023-02-01
epb coletar-despesas --desde 2023
epb coletar-executivo
epb coletar-emendas
epb coletar-tse
epb coletar-pauta --dias 14
epb coletar-estado rj
epb verificar-fontes
epb reserva montar --dados dados/normalizado --destino ../apps/web/out/reserva
epb reserva usar executivo --url https://entenda-politica-brasil.pages.dev/reserva
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

from epb import sanidade
from epb.fontes import camara, senado
from epb.http import Cliente

RAIZ = Path(__file__).resolve().parents[3]
MIGRACOES = RAIZ / "db" / "migrations"

FONTES = {
    "camara": (camara.coletar_deputados, sanidade.FAIXA_DEPUTADOS),
    "senado": (senado.coletar_senadores, sanidade.FAIXA_SENADORES),
}


def _coletar(args: argparse.Namespace) -> int:
    coletar, faixa = FONTES[args.fonte]
    with Cliente() as cliente:
        parlamentares, brutos = coletar(cliente, Path(args.bruto))

    problemas = sanidade.verificar(parlamentares, faixa)
    print(f"{args.fonte}: {len(parlamentares)} registros, {len(brutos)} respostas guardadas")
    if problemas:
        for p in problemas:
            print(f"  sanidade: {p}", file=sys.stderr)
        print("Coleta não carregada por falha nos testes de sanidade.", file=sys.stderr)
        return 1

    if args.saida:
        saida = Path(args.saida)
        saida.mkdir(parents=True, exist_ok=True)
        arquivo = saida / f"{args.fonte}.jsonl"
        with arquivo.open("w", encoding="utf-8") as f:
            for p in parlamentares:
                f.write(json.dumps(p.como_dict(), ensure_ascii=False) + "\n")
        # O site mostra a data da coleta e o link de cada resposta original.
        meta = {
            "fonte": args.fonte,
            "coletado_em": brutos[-1].coletado_em.isoformat() if brutos else None,
            "urls": [b.url for b in brutos],
            "sha256": [b.sha256 for b in brutos],
        }
        (saida / f"{args.fonte}.meta.json").write_text(
            json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        print(f"  normalizado em {arquivo}")

    if args.db:
        import psycopg

        from epb.carga import carregar_parlamentares

        with psycopg.connect(args.db) as conn:
            n = carregar_parlamentares(conn, parlamentares, brutos)
        print(f"  {n} mandatos carregados no banco")
    return 0


def _migrar(args: argparse.Namespace) -> int:
    import psycopg

    from epb.carga import aplicar_migracoes

    with psycopg.connect(args.db) as conn:
        aplicadas = aplicar_migracoes(conn, MIGRACOES)
    print(f"migrações aplicadas: {', '.join(aplicadas) or 'nenhuma pendente'}")
    return 0


def _coletar_votacoes(args: argparse.Namespace) -> int:
    from datetime import date

    from epb import votacoes
    from epb.fontes import camara_votacoes, senado_votacoes

    desde = date.fromisoformat(args.desde)
    hoje = date.today()
    bruto = Path(args.bruto)
    with Cliente() as cliente:
        v_cam, p_cam, b_cam = camara_votacoes.coletar(
            cliente, list(range(desde.year, hoje.year + 1)), bruto
        )
        v_cam = [v for v in v_cam if v.data >= args.desde]
        v_sen, p_sen, b_sen = senado_votacoes.coletar(cliente, desde, hoje, bruto)

    todas = v_cam + v_sen
    props = votacoes.juntar_proposicoes(p_cam, p_sen)
    usadas = {v.proposicao for v in todas}
    props = [p for p in props if p.chave in usadas]
    print(
        f"votações: {len(v_cam)} na Câmara, {len(v_sen)} no Senado; "
        f"{len(props)} proposições; {sum(v.merito for v in todas)} de mérito"
    )
    problemas = votacoes.verificar(todas, props)
    if problemas:
        for p in problemas:
            print(f"  sanidade: {p}", file=sys.stderr)
        print("Votações não gravadas por falha nos testes de sanidade.", file=sys.stderr)
        return 1
    votacoes.gravar(Path(args.saida), todas, props, b_cam + b_sen, desde)
    print(f"  gravado em {args.saida}")
    return 0


def _coletar_despesas(args: argparse.Namespace) -> int:
    from datetime import date

    from epb import despesas
    from epb.fontes import cotas

    ano_corrente = date.today().year
    anos = list(range(args.desde, ano_corrente + 1))
    with Cliente() as cliente:
        lista, brutos = cotas.coletar(cliente, anos, Path(args.bruto))
    por_casa = {c: sum(d.casa == c for d in lista) for c in ("camara", "senado")}
    print(f"despesas {anos[0]}-{anos[-1]}: {por_casa}")
    problemas = despesas.verificar(lista, anos, ano_corrente)
    if problemas:
        for p in problemas:
            print(f"  sanidade: {p}", file=sys.stderr)
        print("Despesas não gravadas por falha nos testes de sanidade.", file=sys.stderr)
        return 1
    despesas.gravar(Path(args.saida), despesas.resumir(lista), anos, brutos)
    print(f"  gravado em {args.saida}")
    return 0


def _coletar_emendas(args: argparse.Namespace) -> int:
    from epb import emendas
    from epb.fontes import emendas as fonte

    saida = Path(args.saida)
    parlamentares = _ler_parlamentares(saida)
    with Cliente() as cliente:
        lista, brutos = fonte.coletar(cliente, Path(args.bruto))
    resumo = emendas.resumir(lista, parlamentares)
    print(f"emendas: {len(lista)} linhas; {len(resumo['pessoas'])} de {len(parlamentares)}")
    print("  parlamentares em exercício com emendas")
    problemas = emendas.verificar(lista, resumo, parlamentares)
    if problemas:
        for p in problemas:
            print(f"  sanidade: {p}", file=sys.stderr)
        print("Emendas não gravadas por falha nos testes de sanidade.", file=sys.stderr)
        return 1
    emendas.gravar(saida, resumo, brutos)
    print(f"  gravado em {saida}")
    return 0


def _ler_parlamentares(saida: Path) -> list[dict]:
    """Os parlamentares da coleta da Câmara e do Senado, feita antes na mesma pasta."""
    return [
        json.loads(linha)
        for casa in ("camara", "senado")
        if (saida / f"{casa}.jsonl").exists()
        for linha in (saida / f"{casa}.jsonl").read_text(encoding="utf-8").splitlines()
        if linha.strip()
    ]


def _coletar_tse(args: argparse.Namespace) -> int:
    import time
    from concurrent.futures import ThreadPoolExecutor
    from datetime import date

    import httpx

    from epb import sancoes, tse
    from epb.fontes import sancoes as fonte_sancoes
    from epb.fontes import tse as fonte

    saida = Path(args.saida)
    cache = Path(args.cache)
    parlamentares = _ler_parlamentares(saida)
    deputados = [p["id_externo"] for p in parlamentares if p["fonte"] == "camara"]
    arquivos: list[fonte.Arquivo] = []
    with Cliente() as cliente:
        cpfs_camara = camara.cpfs_deputados(cliente, deputados)
        print(f"tse: CPF de {len(cpfs_camara)} de {len(deputados)} deputados pela Câmara")
        inicio = time.monotonic()
        anos = fonte.anos_de_eleicao(date.today().year, args.desde)
        with ThreadPoolExecutor(max_workers=4) as pool:
            baixados = pool.map(
                lambda ano: fonte.baixar(cliente, fonte.URL_CANDIDATOS.format(ano=ano), cache),
                anos,
            )
            candidaturas = {ano: a for ano, a in zip(anos, baixados, strict=True) if a}
        arquivos.extend(candidaturas.values())
        print(f"  {len(candidaturas)} arquivos de candidaturas em {time.monotonic() - inicio:.0f}s")

        def ler(ano: int, filtro=None):
            linhas = fonte.linhas(candidaturas[ano].caminho, filtro)
            return (fonte.candidatura(linha) for linha in linhas)

        def do_congresso(coluna) -> bool:
            cargo = coluna("DS_CARGO")
            return cargo in ("DEPUTADO FEDERAL", "SENADOR") or "SUPLENTE" in cargo

        recentes = (
            c for ano in tse.ANOS_MANDATO if ano in candidaturas for c in ler(ano, do_congresso)
        )
        achados = tse.identificar(parlamentares, recentes, cpfs_camara)
        metodos = {m: sum(1 for _, x in achados.values() if x == m) for m in ("camara", "tse_nome")}
        print(f"  CPF de {len(achados)} de {len(parlamentares)} parlamentares: {metodos}")
        cpfs = {cpf for cpf, _ in achados.values()}
        por_cpf = tse.juntar_candidaturas(sorted(candidaturas, reverse=True), ler, cpfs)
        procurados: dict[int, set[str]] = {}
        for lista in por_cpf.values():
            for c in lista:
                procurados.setdefault(c.ano, set()).add(c.sq_candidato)
        print(f"  candidaturas juntadas em {time.monotonic() - inicio:.0f}s")
        bens: dict[str, list[fonte.Bem]] = {}
        anos_bens = [a for a in sorted(procurados) if a >= fonte.PRIMEIRO_ANO_BENS]
        with ThreadPoolExecutor(max_workers=4) as pool:
            baixados = pool.map(
                lambda ano: fonte.baixar(cliente, fonte.URL_BENS.format(ano=ano), cache),
                anos_bens,
            )
            arquivos_bens = {ano: a for ano, a in zip(anos_bens, baixados, strict=True) if a}
        for ano, a in arquivos_bens.items():
            arquivos.append(a)
            sqs = procurados[ano]
            for linha in fonte.linhas(a.caminho, lambda col, sqs=sqs: col("SQ_CANDIDATO") in sqs):
                b = fonte.bem(linha)
                bens.setdefault(f"{ano}:{b.sq_candidato}", []).append(b)
        print(f"  bens lidos em {time.monotonic() - inicio:.0f}s")
        try:
            lista_sancoes, arq_sancoes = fonte_sancoes.coletar(cliente, cache)
            arquivos.extend(arq_sancoes)
        except (httpx.HTTPError, ValueError) as erro:
            print(f"  sanções: Portal indisponível ({erro!r})", file=sys.stderr)
            lista_sancoes = None

    resumo = tse.resumir(achados, por_cpf, bens)
    if lista_sancoes is not None:
        sancoes.anexar(resumo, achados, lista_sancoes)
    com_bens = sum(1 for p in resumo["pessoas"].values() if p["bens"])
    com_sancoes = sum(1 for p in resumo["pessoas"].values() if p.get("sancoes"))
    print(
        f"  {len(resumo['pessoas'])} com candidaturas, {com_bens} com bens, "
        f"{com_sancoes} com sanções no CEIS/CNEP"
    )
    problemas = tse.verificar(parlamentares, achados, resumo)
    if problemas:
        for p in problemas:
            print(f"  sanidade: {p}", file=sys.stderr)
        print("TSE não gravado por falha nos testes de sanidade.", file=sys.stderr)
        return 1
    tse.gravar(saida, resumo, arquivos, {"sancoes_coletadas": lista_sancoes is not None})
    print(f"  gravado em {saida}")
    return 0


def _coletar_executivo(args: argparse.Namespace) -> int:
    from datetime import UTC, datetime

    import httpx

    from epb.fontes import ministros, planalto, siorg

    with Cliente() as cliente:
        orgaos, brutos = siorg.coletar(cliente, Path(args.bruto))
        # Os nomes vêm, nesta ordem: da lista do Planalto lida agora; da página de cada
        # ministério; da cópia da lista do Planalto conferida à mão. Se o gov.br falhar,
        # a estrutura sai mesmo assim.
        lista_planalto: list = []
        atualizado = None
        try:
            r = ministros.pagina_html(cliente, planalto.URL_MINISTROS)
            if r.status_code == 200 and not planalto.pede_verificacao(r.text):
                lista_planalto = planalto.extrair(r.text)
                atualizado = planalto.atualizado_em(r.text)
            else:
                print(
                    "  planalto: lista indisponível (verificação de robô ou erro)", file=sys.stderr
                )
        except httpx.HTTPError as erro:
            print(f"  planalto: indisponível ({erro!r})", file=sys.stderr)
        sites: dict[str, str] = {}
        try:
            sites = ministros.sites_govbr(ministros.pagina_html(cliente, ministros.URL_ORGAOS).text)
        except httpx.HTTPError as erro:
            print(f"  lista de órgãos do gov.br indisponível ({erro!r})", file=sys.stderr)
        faltando = [
            o
            for o in orgaos
            if o.tipo != "presidencia" and not planalto.casar(o.nome, lista_planalto)
        ]
        try:
            titulares_paginas = (
                ministros.coletar_titulares(cliente, faltando, sites) if sites else {}
            )
        except httpx.HTTPError as erro:
            print(f"  titulares: gov.br indisponível ({erro!r})", file=sys.stderr)
            titulares_paginas = {}
    lista_conferida, conferido_em, url_conferida = planalto.conferidos()

    def titular_de(o) -> dict | None:
        if o.tipo == "presidencia":
            return None
        m = planalto.casar(o.nome, lista_planalto)
        if m:
            return {
                "nome": m.nome,
                "cargo": m.cargo,
                "url": planalto.URL_MINISTROS,
                "fonte": "planalto",
                "data": atualizado,
            }
        t = titulares_paginas.get(o.codigo)
        if t:
            return {"nome": t.nome, "cargo": t.cargo, "url": t.url, "fonte": "pagina_orgao"}
        m = planalto.casar(o.nome, lista_conferida)
        if m:
            return {
                "nome": m.nome,
                "cargo": m.cargo,
                "url": url_conferida,
                "fonte": "conferido",
                "data": conferido_em,
            }
        return None

    ministerios = sum(o.tipo == "ministerio" for o in orgaos)
    linhas = [
        o.como_dict() | {"site": ministros.casar(o.nome, sites), "titular": titular_de(o)}
        for o in orgaos
    ]
    from collections import Counter

    fontes = Counter((x["titular"] or {}).get("fonte", "nenhuma") for x in linhas[1:])
    print(f"executivo: {len(orgaos)} órgãos, {ministerios} ministérios")
    print(f"  titulares por fonte: {dict(fontes)}")
    problemas = siorg.verificar(orgaos)
    if problemas:
        for p in problemas:
            print(f"  sanidade: {p}", file=sys.stderr)
        print("Executivo não gravado por falha nos testes de sanidade.", file=sys.stderr)
        return 1
    saida = Path(args.saida)
    saida.mkdir(parents=True, exist_ok=True)
    with (saida / "executivo.jsonl").open("w", encoding="utf-8") as f:
        for linha in linhas:
            f.write(json.dumps(linha, ensure_ascii=False) + "\n")
    meta = {
        "fonte": "executivo",
        "coletado_em": datetime.now(UTC).isoformat(),
        "urls": [b.url for b in brutos] + ([planalto.URL_MINISTROS] if lista_planalto else []),
        "sha256": [b.sha256 for b in brutos],
    }
    (saida / "executivo.meta.json").write_text(
        json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"  gravado em {saida}")
    return 0


def _coletar_pauta(args: argparse.Namespace) -> int:
    from datetime import UTC, date, datetime, timedelta

    import httpx

    from epb.fontes import pauta

    hoje = date.today()
    inicio, fim = hoje - timedelta(days=1), hoje + timedelta(days=args.dias)
    bruto = Path(args.bruto)
    sessoes, brutos, erros = [], [], {}
    with Cliente() as cliente:
        for casa, coletar in (("camara", pauta.coletar_camara), ("senado", pauta.coletar_senado)):
            # Uma Casa fora do ar não impede a outra: a falha fica registrada no meta.
            try:
                s, b = coletar(cliente, inicio, fim, bruto)
            except (httpx.HTTPError, ValueError) as erro:
                erros[casa] = repr(erro)
                print(f"  {casa}: falhou ({erro!r})", file=sys.stderr)
                continue
            sessoes += s
            brutos += b
            print(
                f"pauta {casa}: {len(s)} sessões deliberativas, "
                f"{sum(len(x.itens) for x in s)} itens"
            )
    if len(erros) == 2:
        print("Pauta não gravada: as duas Casas falharam.", file=sys.stderr)
        return 1
    saida = Path(args.saida)
    saida.mkdir(parents=True, exist_ok=True)
    sessoes.sort(key=lambda s: (s.data, s.hora or "", s.casa))
    (saida / "pauta.json").write_text(
        json.dumps(
            {
                "inicio": inicio.isoformat(),
                "fim": fim.isoformat(),
                "sessoes": [s.como_dict() for s in sessoes],
            },
            ensure_ascii=False,
            indent=1,
        ),
        encoding="utf-8",
    )
    meta = {
        "fonte": "pauta",
        "coletado_em": datetime.now(UTC).isoformat(),
        "urls": [b.url for b in brutos],
        "sha256": [b.sha256 for b in brutos],
        "erros": erros,
    }
    (saida / "pauta.meta.json").write_text(
        json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"  gravado em {saida}")
    return 0


def _coletar_estado(args: argparse.Namespace) -> int:
    import time
    from datetime import date

    import httpx

    from epb import estado
    from epb.fontes import alerj
    from epb.fontes import tse as fonte_tse

    uf = args.uf.upper()
    erros: dict[str, str] = {}
    # O TSE continua atualizando o arquivo da eleição do ano (resultados, cassações); o
    # cache guarda os arquivos para sempre, então o do ano corrente é renovado por semana.
    recente = Path(args.cache) / f"consulta_cand_{date.today().year}.zip"
    if recente.exists() and time.time() - recente.stat().st_mtime > 7 * 86400:
        recente.unlink()
    problemas: list[str] = []
    eleicoes = []
    with Cliente() as cliente:
        for ano in args.anos:
            url = fonte_tse.URL_CANDIDATOS.format(ano=ano)
            try:
                arquivo = fonte_tse.baixar(cliente, url, Path(args.cache))
            except httpx.HTTPError as erro:
                erros[f"tse_{ano}"] = repr(erro)
                continue
            if arquivo is None:
                erros[f"tse_{ano}"] = "arquivo ainda não publicado"
                continue
            dados = estado.eleicao(arquivo.caminho, uf, ano, url)
            problemas += estado.verificar_eleicao(dados)
            eleicoes.append(dados)
            print(
                f"estado {uf}: {ano}, {len(dados['candidaturas'])} eleitos "
                f"de {dados['candidatos']} candidatos"
            )

        assembleia = None
        try:
            deputados, urls = alerj.coletar(cliente)
            problemas += alerj.verificar(deputados)
            com_email = sum(1 for d in deputados if d.email)
            print(f"  Alerj: {len(deputados)} deputados, {com_email} com e-mail no perfil")
            try:
                mesa = alerj.coletar_mesa(cliente)
            except httpx.HTTPError as erro:
                erros["alerj_mesa"] = repr(erro)
                mesa = []
            try:
                noticias = alerj.coletar_noticias(cliente)
            except httpx.HTTPError as erro:
                erros["alerj_noticias"] = repr(erro)
                noticias = []
            assembleia = {
                "url": alerj.URL_LISTA,
                "noticias": noticias,
                "url_mesa": alerj.URL_MESA,
                "deputados": [d.como_dict() for d in deputados],
                "mesa": mesa,
            }
        except httpx.HTTPError as erro:
            erros["alerj"] = repr(erro)
            print(f"  Alerj indisponível: {erro!r}", file=sys.stderr)

    if problemas:
        for p in problemas:
            print(f"  sanidade: {p}", file=sys.stderr)
        print("Estado não gravado por falha nos testes de sanidade.", file=sys.stderr)
        return 1
    if assembleia is None and not eleicoes:
        print("Nenhuma fonte do estado respondeu.", file=sys.stderr)
        return 1
    arquivo = estado.gravar(
        Path(args.saida),
        uf,
        {"governo": None, "assembleia": assembleia, "eleicoes": eleicoes, "erros": erros},
    )
    print(f"  gravado em {arquivo}")
    return 0


def _resumir_projetos(args: argparse.Namespace) -> int:
    # A assinatura tem prioridade: não gasta créditos da API.
    usar_api = not os.environ.get("CLAUDE_CODE_OAUTH_TOKEN")
    if usar_api and not os.environ.get("ANTHROPIC_API_KEY"):
        print(
            "Defina ANTHROPIC_API_KEY (API, cobrada por uso) ou CLAUDE_CODE_OAUTH_TOKEN "
            "(assinatura Claude, via `claude setup-token`) para gerar resumos.",
            file=sys.stderr,
        )
        return 1
    import subprocess

    import anthropic
    import httpx

    from epb import resumos
    from epb.fontes import camara_textos
    from epb.modelo import Proposicao

    linhas = Path(args.proposicoes).read_text(encoding="utf-8").splitlines()
    props = [Proposicao(**json.loads(linha)) for linha in linhas if linha.strip()]
    arquivo = Path(args.arquivo)
    atuais = resumos.ler(arquivo)
    arquivo_votacoes = Path(args.proposicoes).with_name("votacoes.jsonl")
    datas = (
        resumos.ultimas_votacoes(arquivo_votacoes.read_text(encoding="utf-8").splitlines())
        if arquivo_votacoes.exists()
        else {}
    )
    fila = resumos.pendentes(props, atuais, datas)
    print(f"resumos: {len(atuais)} prontos, {len(fila)} pendentes; gerando até {args.maximo}")
    feitos = falhas = 0
    ia = anthropic.Anthropic() if usar_api else None
    with Cliente() as cliente:
        for p in fila[: args.maximo]:
            id_camara = p.ids_externos.get("camara")
            try:
                texto = (
                    camara_textos.texto_oficial(cliente, id_camara)
                    if id_camara
                    else resumos.TextoOficial()
                )
                atuais[p.chave] = (
                    resumos.resumir(ia, p, texto)
                    if ia
                    else resumos.resumir_com_claude_code(p, texto)
                )
            except (
                ValueError,
                httpx.HTTPError,
                anthropic.APIError,
                subprocess.TimeoutExpired,
            ) as erro:
                falhas += 1
                print(f"  {p.chave}: {erro}", file=sys.stderr)
                continue
            feitos += 1
            # Grava a cada resumo: uma falha no meio não perde o que já foi pago.
            resumos.gravar(arquivo, atuais)
    print(f"  {feitos} gerados, {falhas} com falha, gravados em {arquivo}")

    # Resumos antigos, de antes do campo tema_principal: uma chamada curta cada.
    oficiais = {p.chave: p.temas_oficiais for p in props}
    sem_tema = resumos.sem_tema(atuais)
    classificados = 0
    for chave in sem_tema[: args.maximo_temas]:
        try:
            r = atuais[chave]
            r["tema_principal"] = (
                resumos.classificar(ia, chave, r, oficiais.get(chave, []))
                if ia
                else resumos.classificar_com_claude_code(chave, r, oficiais.get(chave, []))
            )
        except (ValueError, anthropic.APIError, subprocess.TimeoutExpired) as erro:
            falhas += 1
            print(f"  tema de {chave}: {erro}", file=sys.stderr)
            continue
        classificados += 1
        resumos.gravar(arquivo, atuais)
    if sem_tema:
        print(f"  temas: {classificados} de {len(sem_tema)} resumos antigos classificados")
    return 1 if falhas and not (feitos or classificados) else 0


def _verificar(args: argparse.Namespace) -> int:
    from epb.verificar_fontes import relatorio

    with Cliente() as cliente:
        texto = relatorio(cliente)
    print(texto)
    resumo = os.environ.get("GITHUB_STEP_SUMMARY")
    if resumo:
        with open(resumo, "a", encoding="utf-8") as f:
            f.write(texto)
    return 1 if "| erro |" in texto else 0


def _reserva_montar(args: argparse.Namespace) -> int:
    from epb import reserva

    indice = reserva.montar(Path(args.dados), Path(args.destino))
    print(f"reserva: {', '.join(indice['fontes']) or 'nenhuma fonte completa'}")
    faltam = sorted(set(reserva.ARQUIVOS) - set(indice["fontes"]))
    if faltam:
        print(f"  sem reserva (fonte incompleta ou grande demais): {', '.join(faltam)}")
    return 0


def _reserva_usar(args: argparse.Namespace) -> int:
    from epb import reserva

    try:
        coletado = reserva.usar(args.fonte, args.url, Path(args.saida))
    except Exception as e:  # rede, 404, JSON quebrado: a reserva não serve
        print(f"reserva de {args.fonte} indisponível: {e}", file=sys.stderr)
        return 1
    print(f"{args.fonte}: usando a reserva do site publicado (coletada em {coletado})")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="epb")
    sub = parser.add_subparsers(dest="comando", required=True)

    c = sub.add_parser("coletar", help="coleta uma fonte, valida e grava")
    c.add_argument("fonte", choices=sorted(FONTES))
    c.add_argument("--bruto", default="dados/bruto", help="pasta das respostas originais")
    c.add_argument("--saida", help="pasta para o JSONL normalizado")
    c.add_argument("--db", default=os.environ.get("DATABASE_URL"))
    c.set_defaults(funcao=_coletar)

    cv = sub.add_parser("coletar-votacoes", help="votações nominais do Plenário nas duas Casas")
    cv.add_argument("--desde", default="2023-02-01", help="data inicial (AAAA-MM-DD)")
    cv.add_argument("--bruto", default="dados/bruto")
    cv.add_argument("--saida", default="dados/normalizado")
    cv.set_defaults(funcao=_coletar_votacoes)

    cd = sub.add_parser("coletar-despesas", help="cota parlamentar (CEAP) das duas Casas")
    cd.add_argument("--desde", type=int, default=2023, help="primeiro ano")
    cd.add_argument("--bruto", default="dados/bruto")
    cd.add_argument("--saida", default="dados/normalizado")
    cd.set_defaults(funcao=_coletar_despesas)

    ce = sub.add_parser("coletar-executivo", help="Presidência e ministérios (SIORG)")
    ce.add_argument("--bruto", default="dados/bruto")
    ce.add_argument("--saida", default="dados/normalizado")
    ce.set_defaults(funcao=_coletar_executivo)

    cm = sub.add_parser("coletar-emendas", help="emendas parlamentares (Portal da Transparência)")
    cm.add_argument("--bruto", default="dados/bruto")
    cm.add_argument("--saida", default="dados/normalizado")
    cm.set_defaults(funcao=_coletar_emendas)

    ct = sub.add_parser(
        "coletar-tse", help="candidaturas, bens (TSE) e sanções (CEIS/CNEP) dos parlamentares"
    )
    ct.add_argument("--desde", type=int, default=1994, help="primeira eleição")
    ct.add_argument("--cache", default="cache/tse", help="pasta dos arquivos grandes baixados")
    ct.add_argument("--saida", default="dados/normalizado")
    ct.set_defaults(funcao=_coletar_tse)

    cp = sub.add_parser("coletar-pauta", help="pauta das sessões deliberativas do Plenário")
    cp.add_argument("--dias", type=int, default=14, help="quantos dias à frente")
    cp.add_argument("--bruto", default="dados/bruto")
    cp.add_argument("--saida", default="dados/normalizado")
    cp.set_defaults(funcao=_coletar_pauta)

    cs = sub.add_parser("coletar-estado", help="assembleia e eleições de um estado (por ora, RJ)")
    cs.add_argument("uf", choices=["rj"])
    cs.add_argument("--anos", type=int, nargs="+", default=[2026, 2022], help="eleições gerais")
    cs.add_argument("--cache", default="cache/tse", help="pasta dos arquivos do TSE")
    cs.add_argument("--saida", default="dados/normalizado")
    cs.set_defaults(funcao=_coletar_estado)

    rp = sub.add_parser("resumir-projetos", help="resumos em linguagem simples (API do Claude)")
    rp.add_argument("--proposicoes", default="dados/normalizado/proposicoes.jsonl")
    rp.add_argument("--arquivo", default="../content/resumos/projetos.json")
    rp.add_argument("--maximo", type=int, default=15, help="resumos novos por execução")
    rp.add_argument(
        "--maximo-temas",
        type=int,
        default=40,
        help="resumos antigos que ganham tema por execução (chamada curta, sem PDF)",
    )
    rp.set_defaults(funcao=_resumir_projetos)

    m = sub.add_parser("migrar", help="aplica db/migrations")
    m.add_argument("--db", default=os.environ.get("DATABASE_URL"), required=False)
    m.set_defaults(funcao=_migrar)

    v = sub.add_parser("verificar-fontes", help="confere limitações das APIs ao vivo")
    v.set_defaults(funcao=_verificar)

    rs = sub.add_parser("reserva", help="cópia da última coleta boa, guardada no site publicado")
    rs_sub = rs.add_subparsers(dest="acao", required=True)
    rm = rs_sub.add_parser("montar", help="grava a cópia limpa das fontes completas")
    rm.add_argument("--dados", default="dados/normalizado")
    rm.add_argument("--destino", required=True)
    rm.set_defaults(funcao=_reserva_montar)
    ru = rs_sub.add_parser("usar", help="baixa a reserva de uma fonte que falhou")
    ru.add_argument("fonte")
    ru.add_argument("--url", required=True, help="endereço da pasta /reserva do site publicado")
    ru.add_argument("--saida", default="dados/normalizado")
    ru.set_defaults(funcao=_reserva_usar)

    args = parser.parse_args(argv)
    if args.comando == "migrar" and not args.db:
        parser.error("informe --db ou DATABASE_URL")
    return args.funcao(args)


if __name__ == "__main__":
    sys.exit(main())
