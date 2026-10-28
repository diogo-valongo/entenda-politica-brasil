import io
import json
import zipfile
from pathlib import Path

import httpx
from conftest import cliente_falso

from epb import sancoes, tse
from epb.fontes import sancoes as fonte_sancoes
from epb.fontes import tse as fonte

COLUNAS = [
    "ANO_ELEICAO",
    "NR_TURNO",
    "SG_UF",
    "SG_UE",
    "NM_UE",
    "DS_CARGO",
    "SQ_CANDIDATO",
    "NR_CANDIDATO",
    "NM_CANDIDATO",
    "NM_URNA_CANDIDATO",
    "NR_CPF_CANDIDATO",
    "NR_TITULO_ELEITORAL_CANDIDATO",
    "SG_PARTIDO",
    "DS_SITUACAO_CANDIDATURA",
    "DS_OCUPACAO",
    "DT_NASCIMENTO",
    "DS_GRAU_INSTRUCAO",
    "DS_SIT_TOT_TURNO",
]


def _csv(linhas: list[list[str]], colunas=COLUNAS) -> bytes:
    texto = "\n".join(";".join(f'"{v}"' for v in linha) for linha in [colunas, *linhas])
    return texto.encode("latin-1")


def _zip(arquivos: dict[str, bytes], destino: Path) -> Path:
    with zipfile.ZipFile(destino, "w") as z:
        for nome, conteudo in arquivos.items():
            z.writestr(nome, conteudo)
    return destino


def cand(ano, cargo, uf, sq, nome, urna, cpf, titulo="012345678901", res="ELEITO", turno="1"):
    ue = uf if cargo in ("DEPUTADO FEDERAL", "SENADOR", "1º SUPLENTE") else "71072"
    return [
        str(ano),
        turno,
        uf,
        ue,
        "SÃO PAULO" if ue != uf else uf,
        cargo,
        sq,
        "1234",
        nome,
        urna,
        cpf,
        titulo,
        "PXX",
        "APTO",
        "ADVOGADO",
        "01/02/1970",
        "SUPERIOR COMPLETO",
        res,
    ]


def test_le_o_csv_nacional_e_ignora_os_por_uf(tmp_path):
    linha = cand(2022, "DEPUTADO FEDERAL", "SP", "1", "ANA DE TAL", "ANA", "12345678901")
    caminho = _zip(
        {
            "consulta_cand_2022_BRASIL.csv": _csv([linha]),
            "consulta_cand_2022_SP.csv": _csv([linha]),
            "leiame.pdf": b"%PDF",
        },
        tmp_path / "c.zip",
    )
    lidas = [fonte.candidatura(x) for x in fonte.linhas(caminho)]
    assert len(lidas) == 1
    c = lidas[0]
    assert (c.ano, c.cpf, c.cargo, c.uf, c.municipio, c.eleito) == (
        2022,
        "12345678901",
        "DEPUTADO FEDERAL",
        "SP",
        None,
        True,
    )


def test_marcas_de_nulo_viram_none():
    linha = dict(
        zip(COLUNAS, cand(1994, "PREFEITO", "SP", "9", "X", "X", "-4", "#NULO#"), strict=True)
    )
    linha["DS_SIT_TOT_TURNO"] = "#NULO#"
    c = fonte.candidatura(linha)
    assert c.cpf is None and c.titulo is None and c.resultado is None
    assert c.municipio == "SÃO PAULO"
    assert fonte.valor("1.234,56") == 1234.56
    assert fonte.valor("1234.5") == 1234.5


def _c(**kw) -> fonte.Candidatura:
    linha = dict(zip(COLUNAS, cand(**kw), strict=True))
    return fonte.candidatura(linha)


PARLAMENTARES = [
    {"fonte": "camara", "id_externo": "10", "nome_publico": "Ana", "nome_civil": None, "uf": "SP"},
    {
        "fonte": "senado",
        "id_externo": "20",
        "nome_publico": "Beto",
        "nome_civil": "Roberto da Silva",
        "uf": "MG",
    },
    # Dois candidatos com o mesmo nome no estado: fica de fora.
    {"fonte": "senado", "id_externo": "30", "nome_publico": "Caio", "nome_civil": None, "uf": "RJ"},
]


def test_identifica_pelo_cpf_da_camara_e_pelo_nome_civil_no_tse():
    recentes = [
        _c(
            ano=2022,
            cargo="SENADOR",
            uf="MG",
            sq="2",
            nome="ROBERTO DA SILVA",
            urna="BETO",
            cpf="22222222222",
        ),
        _c(
            ano=2018,
            cargo="1º SUPLENTE",
            uf="RJ",
            sq="3",
            nome="CAIO A",
            urna="CAIO",
            cpf="33333333333",
        ),
        _c(
            ano=2018,
            cargo="SENADOR",
            uf="RJ",
            sq="4",
            nome="CAIO B",
            urna="CAIO",
            cpf="44444444444",
        ),
        # Mesmo nome, outro cargo: não conta para o Senado.
        _c(
            ano=2022,
            cargo="DEPUTADO ESTADUAL",
            uf="MG",
            sq="5",
            nome="ROBERTO DA SILVA",
            urna="BETO",
            cpf="55555555555",
        ),
    ]
    achados = tse.identificar(PARLAMENTARES, recentes, {"10": "11111111111"})
    assert achados == {
        "camara:10": ("11111111111", "camara"),
        "senado:20": ("22222222222", "tse_nome"),
    }


def _ana(ano, sq, **kw):
    """Uma linha crua do CSV, como o filtro de fonte.linhas a vê."""
    base = dict(ano=ano, cargo="VEREADOR", uf="SP", sq=sq, nome="ANA", urna="ANA")
    return dict(zip(COLUNAS, cand(**(base | kw)), strict=True))


def test_junta_anos_sem_cpf_pelo_titulo_ou_nome_e_fica_com_o_ultimo_turno():
    por_ano = {
        2024: [
            # Desde 2024 o TSE não divulga o CPF: acha pelo título.
            _ana(2024, "9", cpf="-4", titulo="012345678901"),
            # Título diferente, mesmo nome e nascimento: acha pelo nome.
            _ana(2024, "10", cpf="-4", titulo="555555555555", cargo="PREFEITO"),
            # Outro nome e outro título: é outra pessoa.
            _ana(2024, "11", cpf="-4", titulo="999999999999", nome="BIA", urna="BIA"),
        ],
        2022: [
            _ana(2022, "7", cpf="11111111111", cargo="GOVERNADOR", res="2º TURNO"),
            _ana(2022, "7", cpf="11111111111", cargo="GOVERNADOR", res="NÃO ELEITO", turno="2"),
            _ana(
                2022,
                "8",
                cpf="99999999999",
                cargo="SENADOR",
                nome="OUTRA",
                urna="OUTRA",
                titulo="777777777777",
            ),
        ],
    }
    lidos = []

    def ler(ano, filtro):
        lidos.append(ano)
        linhas = [x for x in por_ano[ano] if filtro(lambda c, x=x: x.get(c, ""))]
        return [fonte.candidatura(x) for x in linhas]

    lista = tse.juntar_candidaturas([2024, 2022], ler, {"11111111111"})["11111111111"]
    assert [(c.ano, c.sq_candidato, c.resultado) for c in lista] == [
        (2024, "10", "ELEITO"),
        (2024, "9", "ELEITO"),
        (2022, "7", "NÃO ELEITO"),
    ]
    assert lidos == [2024, 2022, 2024]  # só o ano sem CPF é lido de novo


def test_resume_trajetoria_e_bens():
    lista = [
        _c(
            ano=2022,
            cargo="DEPUTADO FEDERAL",
            uf="SP",
            sq="7",
            nome="ANA",
            urna="ANA",
            cpf="11111111111",
            res="ELEITO POR QP",
        ),
        _c(
            ano=2018,
            cargo="DEPUTADO FEDERAL",
            uf="SP",
            sq="5",
            nome="ANA",
            urna="ANA",
            cpf="11111111111",
            res="SUPLENTE",
        ),
        _c(ano=2016, cargo="VEREADOR", uf="SP", sq="3", nome="ANA", urna="ANA", cpf="11111111111"),
    ]
    bens = {
        "2022:7": [
            fonte.Bem(2022, "7", "Apartamento", "APTO EM SP", 500000.0),
            fonte.Bem(2022, "7", "Veículo", "CARRO", 50000.0),
        ],
        "2018:5": [fonte.Bem(2018, "5", "Apartamento", "APTO EM SP", 400000.0)],
    }
    r = tse.resumir_pessoa(lista, bens, "camara")
    assert (r["primeira_candidatura"], r["primeira_vitoria"], r["vitorias"]) == (2016, 2016, 2)
    assert r["candidaturas"][0]["cargo"] == "Deputado federal"
    assert r["candidaturas"][0]["resultado"] == "Eleito por qp"
    assert r["ocupacao"] == "Advogado"
    assert r["bens"]["por_ano"] == {"2018": 400000.0, "2022": 550000.0}
    assert r["bens"]["ultimo_ano"] == 2022
    assert r["bens"]["itens"][0] == {
        "tipo": "Apartamento",
        "descricao": "APTO EM SP",
        "valor": 500000.0,
    }
    assert "cpf" not in str(r).lower()


CABECALHO_CEIS = (
    "CADASTRO;CÓDIGO DA SANÇÃO;TIPO DE PESSOA;CPF OU CNPJ DO SANCIONADO;NOME DO SANCIONADO;"
    "NÚMERO DO PROCESSO;CATEGORIA DA SANÇÃO;DATA INÍCIO SANÇÃO;DATA FINAL SANÇÃO;"
    "ÓRGÃO SANCIONADOR;UF ÓRGÃO SANCIONADOR;FUNDAMENTAÇÃO LEGAL"
)


def _zip_ceis() -> bytes:
    linhas = [
        "CEIS;1;F;111.111.111-11;ANA;0001;Impedimento de contratar;19/04/2017;19/04/2027;"
        "TJSP;SP;LEI 8429 - ART. 12",
        "CEIS;2;J;12.345.678/0001-99;EMPRESA;0002;Inidoneidade;01/01/2020;;CGU;DF;LEI 8666",
        "CEIS;3;F;111.111.111-11;ANA;0003;Suspensão;01/01/2010;01/01/2012;TJSP;SP;LEI X",
    ]
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("20261027_CEIS.csv", "\n".join([CABECALHO_CEIS, *linhas]).encode("latin-1"))
    return buf.getvalue()


def test_le_sancoes_de_pessoas_fisicas_e_anexa_pelo_cpf():
    lista = fonte_sancoes.ler(_zip_ceis(), "ceis")
    assert [(s.cpf, s.processo) for s in lista] == [
        ("11111111111", "0001"),
        ("11111111111", "0003"),
    ]
    resumo = {"pessoas": {"camara:10": {}, "senado:20": {}}}
    achados = {"camara:10": ("11111111111", "camara"), "senado:20": ("22222222222", "tse_nome")}
    sancoes.anexar(resumo, achados, lista)
    ana = resumo["pessoas"]["camara:10"]["sancoes"]
    assert [s["processo"] for s in ana] == ["0001", "0003"]  # a mais recente primeiro
    assert "cpf" not in ana[0]
    assert resumo["pessoas"]["senado:20"]["sancoes"] == []


def test_volta_dias_ate_achar_o_arquivo_do_portal(tmp_path):
    from datetime import date

    pedidos = []

    def responder(req: httpx.Request) -> httpx.Response:
        pedidos.append(req.url.path)
        if req.url.path.endswith("20261026"):
            return httpx.Response(200, content=_zip_ceis())
        if req.url.path.endswith("20261027"):
            return httpx.Response(200, text="<html>arquivo indisponível</html>")
        return httpx.Response(404)

    with cliente_falso(responder) as cliente:
        lista, arquivos = fonte_sancoes.coletar(cliente, tmp_path, date(2026, 10, 28))
    assert len(arquivos) == 2  # CEIS e CNEP
    assert pedidos[:3] == [
        "/download-de-dados/ceis/20261028",
        "/download-de-dados/ceis/20261027",
        "/download-de-dados/ceis/20261026",
    ]
    assert len(lista) == 4


def test_coletar_tse_liga_perfis_bens_e_sancoes_sem_expor_cpf(tmp_path, monkeypatch):
    from epb import cli

    saida = tmp_path / "normalizado"
    saida.mkdir()
    (saida / "camara.jsonl").write_text(
        json.dumps(
            {
                "fonte": "camara",
                "id_externo": "10",
                "nome_publico": "Ana",
                "nome_civil": None,
                "uf": "SP",
            }
        )
        + "\n",
        encoding="utf-8",
    )
    (saida / "senado.jsonl").write_text(
        json.dumps(
            {
                "fonte": "senado",
                "id_externo": "20",
                "nome_publico": "Beto",
                "nome_civil": "Roberto da Silva",
                "uf": "MG",
            }
        )
        + "\n",
        encoding="utf-8",
    )
    cand_2022 = _csv(
        [
            cand(
                2022,
                "DEPUTADO FEDERAL",
                "SP",
                "7",
                "ANA DE TAL",
                "ANA",
                "11111111111",
                res="ELEITO POR QP",
            ),
            cand(
                2022,
                "SENADOR",
                "MG",
                "8",
                "ROBERTO DA SILVA",
                "BETO",
                "22222222222",
                titulo="000000000002",
            ),
        ]
    )
    bens_2022 = _csv(
        [["2022", "7", "Apartamento", "APTO", "300000,00"]],
        [
            "ANO_ELEICAO",
            "SQ_CANDIDATO",
            "DS_TIPO_BEM_CANDIDATO",
            "DS_BEM_CANDIDATO",
            "VR_BEM_CANDIDATO",
        ],
    )

    def zip_de(nome, conteudo):
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w") as z:
            z.writestr(nome, conteudo)
        return buf.getvalue()

    def responder(req: httpx.Request) -> httpx.Response:
        url = str(req.url)
        if url.endswith("/deputados/10"):
            return httpx.Response(200, json={"dados": {"id": 10, "cpf": "11111111111"}})
        if url.endswith("consulta_cand_2022.zip"):
            return httpx.Response(200, content=zip_de("consulta_cand_2022_BRASIL.csv", cand_2022))
        if url.endswith("bem_candidato_2022.zip"):
            return httpx.Response(200, content=zip_de("bem_candidato_2022_BRASIL.csv", bens_2022))
        if "/download-de-dados/ceis/" in url:
            return httpx.Response(200, content=_zip_ceis())
        if "/download-de-dados/cnep/" in url:
            return httpx.Response(200, content=zip_de("x_CNEP.csv", CABECALHO_CEIS.encode()))
        return httpx.Response(403)

    monkeypatch.setattr(cli, "Cliente", lambda: cliente_falso(responder))
    codigo = cli.main(
        [
            "coletar-tse",
            "--desde",
            "2022",
            "--cache",
            str(tmp_path / "cache"),
            "--saida",
            str(saida),
        ]
    )
    assert codigo == 0
    texto = (saida / "tse.json").read_text(encoding="utf-8")
    assert "11111111111" not in texto and "22222222222" not in texto
    pessoas = json.loads(texto)["pessoas"]
    ana, beto = pessoas["camara:10"], pessoas["senado:20"]
    assert ana["vinculo"] == "camara" and beto["vinculo"] == "tse_nome"
    assert ana["bens"]["por_ano"] == {"2022": 300000.0}
    assert [s["processo"] for s in ana["sancoes"]] == ["0001", "0003"]
    assert beto["sancoes"] == [] and beto["bens"] is None
    meta = json.loads((saida / "tse.meta.json").read_text(encoding="utf-8"))
    assert meta["sancoes_coletadas"] is True
