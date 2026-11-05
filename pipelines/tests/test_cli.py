import json

from conftest import fixture

from epb import cli
from epb.bruto import guardar
from epb.fontes import senado
from epb.sanidade import UFS


def test_coletar_grava_jsonl_e_meta_para_o_site(tmp_path, monkeypatch):
    base = senado.extrair_senadores(fixture("senado_lista_atual.json"))[0]
    # Um senado completo: três por UF, para passar nos testes de sanidade.
    sens = [
        base.__class__(**{**base.__dict__, "id_externo": f"{uf}{k}", "uf": uf})
        for uf in sorted(UFS)
        for k in range(3)
    ]

    def coletar_falso(_cliente, pasta):
        return sens, [guardar(pasta, "senado", "https://legis.senado.leg.br/x", b"{}")]

    monkeypatch.setitem(cli.FONTES, "senado", (coletar_falso, (78, 84)))
    saida = tmp_path / "normalizado"
    codigo = cli.main(
        ["coletar", "senado", "--bruto", str(tmp_path / "bruto"), "--saida", str(saida), "--db", ""]
    )

    assert codigo == 0
    linhas = (saida / "senado.jsonl").read_text(encoding="utf-8").splitlines()
    assert len(linhas) == 81
    assert json.loads(linhas[0])["slug"].endswith("-ac")
    meta = json.loads((saida / "senado.meta.json").read_text(encoding="utf-8"))
    assert meta["fonte"] == "senado"
    assert meta["coletado_em"]
    assert meta["urls"] == ["https://legis.senado.leg.br/x"]


def test_coletar_executivo_usa_copia_conferida_quando_o_planalto_pede_verificacao(
    tmp_path, monkeypatch
):
    import httpx
    from conftest import cliente_falso

    from epb.fontes import planalto, siorg

    orgaos_govbr = (
        '<a href="https://www.gov.br/saude/pt-br/">Ministério da Saúde</a>'
        '<a href="https://www.gov.br/fazenda/pt-br/">Ministério da Fazenda</a>'
    )

    def responder(req: httpx.Request) -> httpx.Response:
        url = str(req.url)
        if "estruturaorganizacional" in url:
            return httpx.Response(200, json=fixture("siorg_resumida.json"))
        if url == planalto.URL_MINISTROS:
            return httpx.Response(200, text="<p>What code is in the image?</p>")
        if "orgaos-do-governo" in url:
            return httpx.Response(200, text=orgaos_govbr)
        return httpx.Response(404, text="")

    monkeypatch.setattr(cli, "Cliente", lambda: cliente_falso(responder))
    monkeypatch.setattr(siorg, "verificar", lambda _o: [])
    saida = tmp_path / "normalizado"
    codigo = cli.main(
        ["coletar-executivo", "--bruto", str(tmp_path / "bruto"), "--saida", str(saida)]
    )

    assert codigo == 0
    linhas = [json.loads(x) for x in (saida / "executivo.jsonl").read_text("utf-8").splitlines()]
    por_sigla = {x["sigla"]: x for x in linhas}
    assert por_sigla["PR"]["titular"] is None
    assert por_sigla["MS"]["site"] == "https://www.gov.br/saude/"
    assert por_sigla["MS"]["titular"]["nome"] == "Alexandre Rocha Santos Padilha"
    assert por_sigla["MS"]["titular"]["fonte"] == "conferido"
    assert por_sigla["VPR"]["titular"] is None
