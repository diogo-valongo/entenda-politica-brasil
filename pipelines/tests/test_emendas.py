import io
import zipfile

from epb import emendas
from epb.fontes import emendas as fonte

CABECALHO = (
    "Código da Emenda;Ano da Emenda;Tipo de Emenda;Código do Autor da Emenda;"
    "Nome do Autor da Emenda;Número da emenda;Localidade de aplicação do recurso;"
    "Nome Função;Valor Empenhado;Valor Liquidado;Valor Pago"
)
LINHAS = [
    "202141320017;2021;Emenda Individual - Transferências com Finalidade Definida;4132;"
    "TABATA AMARAL;0017;ARAÇOIABA DA SERRA - SP;Assistência social;100000,00;100000,00;100000,00",
    "202241320015;2022;Emenda Individual - Transferências Especiais;4132;"
    "TABATA AMARAL;0015;SÃO PAULO - SP;Saúde;108783,00;0,00;50000,50",
    "202241320015;2022;Emenda Individual - Transferências Especiais;4132;"
    "TABATA AMARAL;0015;CAMPINAS - SP;Saúde;1000,00;0,00;0,00",
    "202571280004;2025;Emenda de Bancada;7128;BANCADA DE TOCANTINS;0004;TOCANTINS (UF);"
    "Urbanismo;5000000,00;0,00;0,00",
    "Sem informação;2014;Emenda Individual;S/I;Sem informação;S/I;PORTO WALTER - AC;"
    "Defesa nacional;300000,00;0,00;0,00",
    "202441440013;2024;Emenda Individual;4144;JOSÉ SILVA;0013;BRASÍLIA - DF;Saúde;10,00;0,00;0,00",
]


def _zip() -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr(fonte.ARQUIVO, "\n".join([CABECALHO, *LINHAS]).encode("latin-1"))
    return buf.getvalue()


PARLAMENTARES = [
    {
        "fonte": "camara",
        "id_externo": "204534",
        "nome_publico": "Tabata Amaral",
        "nome_civil": None,
    },
    # Dois "José Silva": o nome não serve para identificar ninguém.
    {"fonte": "camara", "id_externo": "1", "nome_publico": "José Silva", "nome_civil": None},
    {"fonte": "senado", "id_externo": "2", "nome_publico": "Jose Silva", "nome_civil": None},
]


def test_le_o_csv_do_portal_e_descarta_linhas_sem_autor():
    lista = fonte.ler(_zip())
    assert len(lista) == 5
    e = lista[1]
    assert (e.codigo, e.ano, e.autor, e.funcao, e.empenhado, e.pago) == (
        "202241320015",
        2022,
        "TABATA AMARAL",
        "Saúde",
        108783.0,
        50000.5,
    )
    assert e.url.endswith("codigoEmenda=202241320015")


def test_casa_por_nome_e_ignora_homonimos_e_bancadas():
    resumo = emendas.resumir(fonte.ler(_zip()), PARLAMENTARES)
    assert list(resumo["pessoas"]) == ["camara:204534"]
    p = resumo["pessoas"]["camara:204534"]
    # A emenda 0015 tem duas localidades, mas conta como uma.
    assert p["emendas"] == 2
    assert p["empenhado"] == 209783.0
    assert p["pago"] == 150000.5
    assert p["por_ano"]["2022"] == {"empenhado": 109783.0, "pago": 50000.5}
    assert p["por_funcao"][0] == {"funcao": "Saúde", "empenhado": 109783.0, "pago": 50000.5}
    assert p["por_tipo"][0]["tipo"] == "Emenda Individual - Transferências Especiais"
    assert p["maiores"][0]["codigo"] == "202241320015"
    assert [x["localidade"] for x in p["localidades"]][:2] == [
        "SÃO PAULO - SP",
        "ARAÇOIABA DA SERRA - SP",
    ]


def test_normaliza_acentos_e_pontuacao():
    assert emendas.normalizar("Zé  Trovão-Filho") == "ZE TROVAO FILHO"


def test_verificar_aponta_arquivo_curto_e_poucos_casados():
    lista = fonte.ler(_zip())
    problemas = emendas.verificar(lista, emendas.resumir(lista, PARLAMENTARES), PARLAMENTARES)
    assert any("linhas" in p for p in problemas)
    assert any("1 de 3" in p for p in problemas)
