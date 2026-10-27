import httpx
from conftest import cliente_falso, fixture

from epb.fontes import siorg


def test_normaliza_presidencia_ministerios_e_orgaos():
    orgaos = siorg.normalizar(fixture("siorg_resumida.json")["unidades"])
    assert [(o.sigla, o.tipo) for o in orgaos] == [
        ("PR", "presidencia"),
        ("CC-PR", "orgao_presidencia"),
        ("VPR", "orgao_presidencia"),
        ("MF", "ministerio"),
        ("MS", "ministerio"),
    ]
    assert orgaos[0].url.endswith("/unidade-organizacional/26")


def test_sanidade_exige_presidencia_e_faixa_de_ministerios():
    orgaos = siorg.normalizar(fixture("siorg_resumida.json")["unidades"])
    problemas = siorg.verificar(orgaos)
    assert problemas == ["2 ministérios, fora da faixa esperada (20 a 45)"]
    assert "Presidência" in siorg.verificar([])[0]


def test_coletar_guarda_bruto(pasta_bruto):
    def responder(req: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=fixture("siorg_resumida.json"))

    with cliente_falso(responder) as cliente:
        orgaos, brutos = siorg.coletar(cliente, pasta_bruto)
    assert len(orgaos) == 5
    assert brutos[0].orgao == "siorg"
