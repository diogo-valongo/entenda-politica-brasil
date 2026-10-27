import csv
import io
import zipfile

import httpx
from conftest import cliente_falso, fixture

from epb import despesas
from epb.fontes import cotas


def _zip_csv(linhas: list[dict]) -> bytes:
    texto = io.StringIO()
    escritor = csv.DictWriter(texto, fieldnames=list(linhas[0]), delimiter=";")
    escritor.writeheader()
    escritor.writerows(linhas)
    saida = io.BytesIO()
    with zipfile.ZipFile(saida, "w") as z:
        z.writestr("Ano-2026.csv", "﻿" + texto.getvalue())
    return saida.getvalue()


def _linhas_camara() -> list[dict]:
    linhas = fixture("camara_ceap_linhas.json")
    lideranca = {**linhas[0], "ideCadastro": "", "cpf": "", "txNomeParlamentar": "LIDERANÇA"}
    return linhas + [lideranca]


def test_le_csv_real_da_camara_e_ignora_liderancas():
    lista = cotas.ler_camara(_zip_csv(_linhas_camara()))
    assert len(lista) == 4
    d = lista[1]
    assert d.casa == "camara" and d.id_parlamentar == "62881"
    assert (d.ano, d.mes, d.data) == (2026, 1, "2026-01-29")
    assert d.valor == 117.72  # valor líquido, depois da glosa
    assert d.tipo == "Manutenção de escritório de apoio à atividade parlamentar"
    assert d.url_documento.endswith("8051937.pdf")


def test_le_api_real_do_senado():
    lista = cotas.ler_senado(fixture("senado_ceaps.json"))
    assert lista[0].id_parlamentar == "6338"
    assert lista[0].valor == 440.5
    assert lista[0].tipo == "Aluguel de imóveis para escritório político"
    assert lista[0].url_documento is None


def test_coletar_baixa_as_duas_casas_por_ano(pasta_bruto):
    pedidos = []

    def responder(req: httpx.Request) -> httpx.Response:
        pedidos.append(str(req.url))
        if "camara" in req.url.host:
            return httpx.Response(200, content=_zip_csv(_linhas_camara()))
        return httpx.Response(200, json=fixture("senado_ceaps.json"))

    with cliente_falso(responder) as cliente:
        lista, brutos = cotas.coletar(cliente, [2026], pasta_bruto)
    assert len(pedidos) == 2
    assert {d.casa for d in lista} == {"camara", "senado"}
    assert brutos[0].caminho.suffix == ".zip"


def _d(id_, ano, mes, valor, forn="A", cnpj="1", tipo="T", url=None):
    return cotas.Despesa(
        "camara", id_, ano, mes, f"{ano}-{mes:02d}-01", tipo, forn, cnpj, valor, url
    )


def test_resumo_por_pessoa():
    r = despesas.resumir_pessoa(
        [
            _d("1", 2025, 1, 100.0),
            _d("1", 2025, 2, 50.0, forn="B", cnpj="2"),
            _d("1", 2026, 1, -10.0),
        ]
    )
    assert r["total"] == 140.0
    assert r["por_ano"] == {"2025": 150.0, "2026": -10.0}
    assert r["por_mes"]["2025-02"] == 50.0
    assert r["fornecedores"][0] == {"nome": "A", "cnpj_cpf": "1", "total": 90.0, "notas": 2}
    assert r["maiores"][0]["valor"] == 100.0


def test_medianas_por_casa_e_ano():
    r = despesas.resumir(
        [_d("1", 2025, 1, 100.0), _d("2", 2025, 1, 300.0), _d("3", 2025, 1, 200.0)]
    )
    assert r["medianas"]["camara"] == {"2025": 200.0}
    assert r["medianas"]["senado"] == {}
    assert set(r["pessoas"]) == {"camara:1", "camara:2", "camara:3"}


def test_sanidade_acusa_ano_fechado_com_poucas_despesas():
    poucas = [_d("1", 2025, 1, 10.0)]
    problemas = despesas.verificar(poucas, [2025, 2026], ano_corrente=2026)
    assert any("camara 2025" in p for p in problemas)
    assert not any("2026" in p for p in problemas)
