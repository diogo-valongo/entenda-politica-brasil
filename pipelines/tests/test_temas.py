import pytest

from epb import temas


@pytest.mark.parametrize(
    ("oficial", "esperado"),
    [
        # Temas da Câmara (/referencias/proposicoes/codTema)
        ("Saúde", "saude"),
        ("Direito Penal e Processual Penal", "seguranca"),
        ("Defesa e Segurança", "seguranca"),
        ("Direitos Humanos e Minorias", "direitos"),
        ("Finanças Públicas e Orçamento", "impostos"),
        ("Trabalho e Emprego", "economia"),
        ("Direito e Defesa do Consumidor", "economia"),
        ("Educação", "educacao"),
        ("Arte, Cultura e Religião", "educacao"),
        ("Meio Ambiente e Desenvolvimento Sustentável", "ambiente"),
        ("Agricultura, Pecuária, Pesca e Extrativismo", "ambiente"),
        ("Estrutura Fundiária", "ambiente"),
        ("Viação, Transporte e Mobilidade", "infraestrutura"),
        ("Energia, Recursos Hídricos e Minerais", "infraestrutura"),
        ("Previdência e Assistência Social", "previdencia"),
        ("Política, Partidos e Eleições", "governo"),
        ("Administração Pública", "governo"),
        ("Direito Civil e Processual Civil", "governo"),
        ("Homenagens e Datas Comemorativas", None),
        # Hierarquias do Senado (/processo, classificacoes)
        ("Política Social / Trabalho e Emprego / Jornada de Trabalho", "economia"),
        ("Economia e Desenvolvimento / Tributos", "impostos"),
        ("Jurídico / Direito Penal e Processual Penal", "seguranca"),
    ],
)
def test_tema_de(oficial, esperado):
    assert temas.tema_de(oficial) == esperado


def test_mapear_mantem_a_ordem_sem_repetir():
    assert temas.mapear(
        ["Saúde", "Homenagens e Datas Comemorativas", "Previdência e Assistência Social", "Saúde"]
    ) == [
        "saude",
        "previdencia",
    ]


def test_da_camara_ordena_pela_relevancia():
    corpo = {
        "dados": [
            {"codTema": 46, "tema": "Educação", "relevancia": 0},
            {"codTema": 56, "tema": "Saúde", "relevancia": 2},
        ]
    }
    assert temas.da_camara(corpo) == ["Saúde", "Educação"]


def test_do_senado_le_a_hierarquia():
    processo = {
        "classificacoes": [{"descricao": "Saúde", "descricaoHierarquia": "Política Social / Saúde"}]
    }
    assert temas.do_senado(processo) == ["Política Social / Saúde"]
    assert temas.do_senado({}) == []
