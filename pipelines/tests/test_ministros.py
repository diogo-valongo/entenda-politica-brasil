from epb.fontes import ministros

PAGINA = """
<html><head><script>var x = "Ministro de Estado";</script></head><body>
<nav><a>Ministro de Estado da Saúde</a></nav>
<h1>Composição</h1><h2>Ministro</h2>
<div><strong>Alexandre Rocha Santos Padilha</strong><p>MINISTRO(A) DE ESTADO DA SAÚDE</p></div>
<h2>Secretaria Executiva - SE</h2><p>Fulano de Tal</p><p>Secretário-Executivo</p>
</body></html>
"""


def test_extrai_nome_antes_do_cargo_ignorando_menus_e_scripts():
    assert ministros.extrair_titular(PAGINA) == (
        "Alexandre Rocha Santos Padilha",
        "MINISTRO(A) DE ESTADO DA SAÚDE",
    )


def test_extrai_nome_depois_do_cargo_e_na_mesma_linha():
    depois = "<p>Ministra de Estado da Cultura</p><p>Maria da Silva Souza</p>"
    assert ministros.extrair_titular(depois)[0] == "Maria da Silva Souza"
    mesma = "<p>Ministro de Estado dos Transportes: João Pereira Lima</p>"
    assert ministros.extrair_titular(mesma) == (
        "João Pereira Lima",
        "Ministro de Estado dos Transportes",
    )


def test_ignora_interino_e_pagina_sem_cargo():
    interino = "<p>Fulano Beltrano</p><p>Ministro de Estado Interino</p>"
    assert ministros.extrair_titular(interino) is None
    assert ministros.extrair_titular("<p>Gabinete</p><p>Chefe de Gabinete</p>") is None


def test_base_govbr():
    assert ministros.base_govbr("https://www.gov.br/saude/pt-br") == "https://www.gov.br/saude/"
    assert ministros.base_govbr("https://gov.br/mec") == "https://www.gov.br/mec/"
    assert ministros.base_govbr("https://www2.planalto.gov.br") is None
