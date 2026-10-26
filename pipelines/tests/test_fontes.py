from datetime import date

import httpx
import pytest
from conftest import cliente_falso, fixture

from epb.fontes import camara, senado
from epb.modelo import slugify


def responder_camara(request: httpx.Request) -> httpx.Response:
    pagina = request.url.params.get("pagina", "1")
    return httpx.Response(200, json=fixture(f"camara_deputados_p{pagina}.json"))


def test_camara_percorre_paginas_e_guarda_bruto(pasta_bruto):
    with cliente_falso(responder_camara) as cliente:
        deputados, brutos = camara.coletar_deputados(cliente, pasta_bruto)

    assert [d.id_externo for d in deputados] == ["900001", "900002", "900003"]
    assert len(brutos) == 2
    assert all(b.caminho.exists() and len(b.sha256) == 64 for b in brutos)


def test_camara_normaliza_deputado():
    d = camara.normalizar_deputado(fixture("camara_deputados_p2.json")["dados"][0])
    assert d.cargo == "Deputado Federal"
    assert d.uf == "PE"
    assert d.partido is None  # sigla vazia vira nulo
    assert (d.inicio_mandato, d.fim_mandato) == (date(2023, 2, 1), date(2027, 1, 31))
    assert d.slug == "celia-modelo-pe"


@pytest.mark.parametrize(
    ("legislatura", "inicio", "fim"),
    [
        (57, date(2023, 2, 1), date(2027, 1, 31)),
        (58, date(2027, 2, 1), date(2031, 1, 31)),
        (49, date(1991, 2, 1), date(1995, 1, 31)),
    ],
)
def test_datas_legislatura(legislatura, inicio, fim):
    assert camara.datas_legislatura(legislatura) == (inicio, fim)


def test_senado_normaliza_mandato_de_oito_anos():
    sens = senado.extrair_senadores(fixture("senado_lista_atual.json"))
    davi, elisa = sens
    assert (davi.inicio_mandato, davi.fim_mandato) == (date(2019, 2, 1), date(2027, 1, 31))
    assert davi.nome_civil == "Davi Fictício da Silva"
    assert elisa.extras["participacao"] == "1º Suplente"
    assert elisa.fim_mandato == date(2031, 1, 31)


def test_senado_aceita_objeto_unico_em_vez_de_lista():
    sens = senado.extrair_senadores(fixture("senado_lista_unico.json"))
    assert len(sens) == 1
    assert sens[0].fim_mandato == date(2027, 1, 31)


def test_cliente_repete_apos_429():
    chamadas = []

    def responder(request):
        chamadas.append(1)
        if len(chamadas) < 3:
            return httpx.Response(429, headers={"Retry-After": "1"})
        return httpx.Response(200, json={"ok": True})

    with cliente_falso(responder) as cliente:
        assert cliente.get("https://exemplo.gov.br/x").json() == {"ok": True}
    assert len(chamadas) == 3


def test_cliente_desiste_depois_das_tentativas():
    with cliente_falso(lambda r: httpx.Response(503)) as cliente:
        with pytest.raises(httpx.HTTPStatusError):
            cliente.get("https://exemplo.gov.br/x")


def test_slugify_remove_acentos():
    assert slugify("José da Conceição Júnior") == "jose-da-conceicao-junior"
