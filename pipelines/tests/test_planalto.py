from conftest import fixture

from epb.fontes import planalto, siorg

PAGINA = """
<span class="documentModified">Atualizado em 05/05/2026 15h23</span>
<div id="parent-fieldname-text">
<p><strong>Ministra de Estado da Casa Civil da Presidência da República</strong></p>
<p style="padding-left: 30px; ">Miriam Belchior</p>
<p><strong>Advocacia-Geral da União</strong></p>
<p style="padding-left: 30px; ">Jorge Rodrigo Araújo Messias</p>
<p><strong>Ministro de Estado da Fazenda&nbsp;</strong></p>
<p style="padding-left: 30px; ">Dario Carnevalli Durigan</p>
<p><strong>Ministro de Estado da Saúde</strong></p>
<p style="padding-left: 30px; ">Alexandre Rocha Santos Padilha</p>
<p><strong>Ministra de Estado do Desenvolvimento Agrário e Agricultura Familiar</strong></p>
<p style="padding-left: 30px; ">Fernanda Machiaveli Morão de Oliveira</p>
<p><strong>Ministro de Estado do Desenvolvimento e Assistência Social, Família e Combate à Fome
</strong></p>
<p style="padding-left: 30px; ">José Wellington Barroso de Araujo Dias</p>
</div>
"""


def test_extrai_pares_cargo_e_nome_e_a_data():
    lista = planalto.extrair(PAGINA)
    assert len(lista) == 6
    assert lista[2] == planalto.Ministro(
        "Ministro de Estado da Fazenda", "Dario Carnevalli Durigan"
    )
    assert planalto.atualizado_em(PAGINA) == "2026-05-05"


def test_reconhece_a_verificacao_de_robo():
    assert planalto.pede_verificacao("<p>What code is in the image?</p>")
    assert not planalto.pede_verificacao(PAGINA)
    assert planalto.extrair("<p>What code is in the image?</p>") == []


def test_casa_cargo_com_orgao_do_siorg():
    lista = planalto.extrair(PAGINA)
    nome = lambda o: (planalto.casar(o, lista) or planalto.Ministro("", "")).nome  # noqa: E731
    assert nome("Casa Civil da Presidência da República") == "Miriam Belchior"
    assert nome("Advocacia-Geral da União") == "Jorge Rodrigo Araújo Messias"
    assert nome("Ministério da Saúde") == "Alexandre Rocha Santos Padilha"
    assert nome("Ministério do Desenvolvimento Agrário e Agricultura Familiar").startswith(
        "Fernanda"
    )
    assert nome(
        "Ministério do Desenvolvimento e Assistência Social, Família e Combate à Fome"
    ).startswith("José Wellington")
    assert planalto.casar("Vice-Presidência da República", lista) is None
    assert planalto.casar("Ministério dos Transportes", lista) is None


def test_copia_conferida_cobre_todos_os_ministerios_do_siorg_de_exemplo():
    lista, conferido, url = planalto.conferidos()
    assert conferido and url.startswith("https://www.gov.br/planalto/")
    assert len(lista) >= 30
    for o in siorg.normalizar(fixture("siorg_resumida.json")["unidades"]):
        if o.tipo == "ministerio":
            assert planalto.casar(o.nome, lista), o.nome


def test_copia_conferida_casa_cada_nome_oficial_de_ministerio():
    lista, _, _ = planalto.conferidos()
    nomes = [
        "Ministério da Agricultura e Pecuária",
        "Ministério das Cidades",
        "Ministério da Ciência, Tecnologia e Inovação",
        "Ministério das Comunicações",
        "Ministério da Cultura",
        "Ministério da Defesa",
        "Ministério do Desenvolvimento Agrário e Agricultura Familiar",
        "Ministério do Desenvolvimento e Assistência Social, Família e Combate à Fome",
        "Ministério do Desenvolvimento, Indústria, Comércio e Serviços",
        "Ministério dos Direitos Humanos e da Cidadania",
        "Ministério da Educação",
        "Ministério do Empreendedorismo, da Microempresa e da Empresa de Pequeno Porte",
        "Ministério do Esporte",
        "Ministério da Fazenda",
        "Ministério da Gestão e da Inovação em Serviços Públicos",
        "Ministério da Igualdade Racial",
        "Ministério da Integração e do Desenvolvimento Regional",
        "Ministério da Justiça e Segurança Pública",
        "Ministério do Meio Ambiente e Mudança do Clima",
        "Ministério de Minas e Energia",
        "Ministério das Mulheres",
        "Ministério da Pesca e Aquicultura",
        "Ministério do Planejamento e Orçamento",
        "Ministério de Portos e Aeroportos",
        "Ministério dos Povos Indígenas",
        "Ministério da Previdência Social",
        "Ministério das Relações Exteriores",
        "Ministério da Saúde",
        "Ministério do Trabalho e Emprego",
        "Ministério dos Transportes",
        "Ministério do Turismo",
        "Casa Civil da Presidência da República",
        "Secretaria-Geral da Presidência da República",
        "Secretaria de Relações Institucionais da Presidência da República",
        "Secretaria de Comunicação Social da Presidência da República",
        "Gabinete de Segurança Institucional da Presidência da República",
        "Advocacia-Geral da União",
        "Controladoria-Geral da União",
    ]
    vistos = set()
    for n in nomes:
        m = planalto.casar(n, lista)
        assert m, n
        vistos.add(m.nome)
    assert len(vistos) == len(nomes)
