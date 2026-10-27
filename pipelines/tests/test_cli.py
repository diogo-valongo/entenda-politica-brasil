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
