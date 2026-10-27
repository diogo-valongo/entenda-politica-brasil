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


LISTA = """
<a href="https://www.gov.br/saude/pt-br/">Ministério da Saúde</a>
<a href="http://www.gov.br/mdh/pt-br/">Ministério dos Direitos Humanos e Cidadania</a>
<a href="https://www.gov.br/mdr/pt-br/">Ministério da Integração e Desenvolvimento Regional</a>
<a href="http://www.gov.br/casacivil/pt-br/">Casa Civil</a>
<a href="https://www.gov.br/pt-br/servicos">Serviços</a>
"""


def test_casa_nomes_do_siorg_com_a_lista_do_govbr():
    sites = ministros.sites_govbr(LISTA)
    assert sites["Ministério da Saúde"] == "https://www.gov.br/saude/"
    assert ministros.casar("Ministério dos Direitos Humanos e da Cidadania", sites).endswith(
        "/mdh/"
    )
    assert ministros.casar(
        "Ministério da Integração e do Desenvolvimento Regional", sites
    ).endswith("/mdr/")
    assert ministros.casar("Casa Civil da Presidência da República", sites).endswith("/casacivil/")
    assert ministros.casar("Ministério dos Transportes", sites) is None


def test_aceita_cargo_sem_de_estado_e_com_espaco_no_a():
    mdic = (
        "<p>Ministro</p><p>Márcio Fernando Elias Rosa</p>"
        "<p>MINISTRO(A) DO DESENVOLVIMENTO, INDÚSTRIA, COMÉRCIO E SERVIÇOS</p>"
    )
    assert ministros.extrair_titular(mdic)[0] == "Márcio Fernando Elias Rosa"
    mapa = (
        "<p>MINISTRO</p><p>André Carlos Alves de Paula Filho</p>"
        "<p>MINISTRO (A) DE ESTADO DO MINISTÉRIO DA AGRICULTURA E PECUÁRIA</p>"
    )
    assert ministros.extrair_titular(mapa)[0] == "André Carlos Alves de Paula Filho"
    casa_civil = "<p>Maria Souza Lima</p><p>Ministra-Chefe da Casa Civil</p>"
    assert ministros.extrair_titular(casa_civil)[0] == "Maria Souza Lima"
    agu = "<p>Jorge Rodrigo Messias</p><p>Advogado-Geral da União</p>"
    assert ministros.extrair_titular(agu)[0] == "Jorge Rodrigo Messias"


def test_nao_confunde_gabinete_nem_assessor_do_ministro():
    html = (
        "<p>Pedro Augusto Machado</p>"
        "<p>ASSESSOR (A) ESPECIAL DO GABINETE DO (A) MINISTRO (A)</p>"
        "<p>Adriana Vilela Toledo</p><p>GABINETE DO MINISTRO</p>"
    )
    assert ministros.extrair_titular(html) is None


def test_subpaginas_segue_links_do_ministro_e_ignora_galeria():
    base = "https://www.gov.br/agricultura/"
    html = """
    <a href="https://www.gov.br/agricultura/pt-br/composicao/quem-e-quem-link">Quem é quem</a>
    <a href="https://www.gov.br/agricultura/pt-br/composicao/agenda-de-autoridades/ministro-e-assessorias">M</a>
    <a href="https://www.gov.br/agricultura/pt-br/composicao/galeria-de-ministros">G</a>
    <a href="https://www.gov.br/saude/pt-br/composicao/ministro">Outro site</a>
    <a href="https://www.gov.br/agricultura/pt-br/assuntos/noticias">N</a>
    """
    assert ministros.subpaginas(html, base) == [
        base + "pt-br/composicao/agenda-de-autoridades/ministro-e-assessorias",
        base + "pt-br/composicao/quem-e-quem-link",
    ]


def test_capitaliza_nomes_em_maiusculas():
    assert ministros.capitalizar("MARGARETH MENEZES DA PURIFICAÇÃO") == (
        "Margareth Menezes da Purificação"
    )
    assert ministros.capitalizar("Marcos Antonio Amaro Dos Santos") == (
        "Marcos Antonio Amaro dos Santos"
    )
    assert ministros.capitalizar("Luiz Marinho") == "Luiz Marinho"


def test_subpaginas_poe_gabinete_do_ministro_antes_das_secretarias():
    base = "https://www.gov.br/mma/"
    html = """
    <a href="https://www.gov.br/mma/pt-br/composicao/secex/quem-e-quem">S</a>
    <a href="https://www.gov.br/mma/pt-br/composicao/gm/quem-e-quem">GM</a>
    <a href="https://www.gov.br/mma/pt-br/composicao/secretaria-executiva">SE</a>
    <a href="https://www.gov.br/fazenda/pt-br/central-de-conteudo/discursos-do-ministro">D</a>
    """
    assert ministros.subpaginas(html, base) == [
        base + "pt-br/composicao/gm/quem-e-quem",
        base + "pt-br/composicao/secex/quem-e-quem",
        base + "pt-br/composicao/secretaria-executiva",
    ]


def test_descarta_rotulos_e_tratamentos():
    perfil = "<p>Ministro da Defesa</p><p>Perfil Profissional</p>"
    assert ministros.extrair_titular(perfil) is None
    pdf = "<p>Visualizar PDF</p><p>Ministro da Fazenda, Fulano participa de reunião</p>"
    assert ministros.extrair_titular(pdf) is None
    mre = "<p>Embaixador Mauro Vieira</p><p>Ministro de Estado das Relações Exteriores</p>"
    assert ministros.extrair_titular(mre)[0] == "Mauro Vieira"
