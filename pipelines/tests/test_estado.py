import csv
import io
import json
import zipfile
from pathlib import Path

from epb import estado
from epb.fontes import alerj

FIXTURES = Path(__file__).parent / "fixtures"


def test_lista_da_alerj():
    deputados = alerj.ler_lista((FIXTURES / "alerj_quem_sao.html").read_text(encoding="utf-8"))
    assert len(deputados) == 4
    alan = next(d for d in deputados if d.id == "505")
    assert alan.nome == "Alan Lopes"
    assert alan.partido == "PL"
    assert alan.url == "https://www.alerj.rj.gov.br/Deputados/PerfilDeputado/505?Legislatura=20"
    # Blocos de líder têm outra classe e não podem sumir da lista.
    assert any(d.lider for d in deputados)
    # Fotos com espaço no nome do arquivo saem com a URL codificada.
    assert all(" " not in (d.foto or "") for d in deputados)


def test_perfil_da_alerj():
    perfil = alerj.ler_perfil((FIXTURES / "alerj_perfil.html").read_text(encoding="utf-8"))
    assert perfil == {
        "email": "alanlopes@alerj.rj.gov.br",
        "telefone": "(21) 2588-1000",
        "posse": "11/01/2023",
    }


def test_mesa_da_alerj():
    mesa = alerj.ler_mesa((FIXTURES / "alerj_mesa.html").read_text(encoding="utf-8"))
    assert mesa[0]["cargo"] == "Presidente" and mesa[0]["partido"]
    assert mesa[1]["cargo"] == "1º vice-presidente"
    assert all(m["nome"] and m["id"] for m in mesa)


def test_nome_proprio():
    assert alerj.nome_proprio("MARINA DO MST") == "Marina do MST"
    assert alerj.nome_proprio("DR. DEODALTO") == "Dr. Deodalto"
    assert alerj.nome_proprio("VALDECY DA SAÚDE") == "Valdecy da Saúde"


def test_verificar_alerj():
    poucos = [
        alerj.Deputado(id=str(i), nome="X", partido="PL", url="", foto=None) for i in range(10)
    ]
    assert alerj.verificar(poucos)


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
    "SG_PARTIDO",
    "DS_SIT_TOT_TURNO",
]


def _zip(tmp_path: Path, linhas: list[dict]) -> Path:
    texto = io.StringIO()
    escritor = csv.DictWriter(texto, fieldnames=COLUNAS, delimiter=";")
    escritor.writeheader()
    escritor.writerows(linhas)
    caminho = tmp_path / "consulta_cand_2026.zip"
    with zipfile.ZipFile(caminho, "w") as z:
        z.writestr("consulta_cand_2026_BRASIL.csv", texto.getvalue().encode("latin-1"))
    return caminho


def _linha(sq, cargo, nome, resultado, turno=1, uf="RJ", partido="PL"):
    return {
        "ANO_ELEICAO": "2026",
        "NR_TURNO": str(turno),
        "SG_UF": uf,
        "SG_UE": uf,
        "NM_UE": uf,
        "DS_CARGO": cargo,
        "SQ_CANDIDATO": sq,
        "NR_CANDIDATO": "22",
        "NM_CANDIDATO": nome,
        "NM_URNA_CANDIDATO": nome,
        "SG_PARTIDO": partido,
        "DS_SIT_TOT_TURNO": resultado,
    }


def test_eleicao_do_estado(tmp_path):
    caminho = _zip(
        tmp_path,
        [
            _linha("1", "GOVERNADOR", "FULANO", "2º TURNO"),
            _linha("1", "GOVERNADOR", "FULANO", "ELEITO", turno=2),
            _linha("2", "GOVERNADOR", "BELTRANO", "NÃO ELEITO"),
            _linha("3", "DEPUTADO ESTADUAL", "CICLANA", "ELEITO POR QP"),
            _linha("4", "DEPUTADO ESTADUAL", "OUTRA", "ELEITO POR QP", uf="SP"),
            _linha("5", "DEPUTADO ESTADUAL", "SUPLENTE", "SUPLENTE"),
        ],
    )
    dados = estado.eleicao(caminho, "RJ", 2026, "url")
    assert dados["candidatos"] == 4
    nomes = [(c["cargo"], c["nome_urna"], c["turno"]) for c in dados["candidaturas"]]
    assert nomes == [("Governador", "Fulano", 2), ("Deputado estadual", "Ciclana", 1)]
    # Com governador e um deputado, a contagem do RJ não fecha.
    assert estado.verificar_eleicao(dados)
    # Sem eleitos (resultado ainda não publicado), não é erro.
    assert estado.verificar_eleicao({"ano": 2026, "candidaturas": []}) == []


def test_gravar(tmp_path):
    arquivo = estado.gravar(tmp_path, "rj", {"eleicoes": []})
    corpo = json.loads(arquivo.read_text(encoding="utf-8"))
    assert arquivo.name == "estado-rj.json"
    assert corpo["uf"] == "RJ" and corpo["coletado_em"]


def test_noticias_da_alerj():
    noticias = alerj.ler_noticias((FIXTURES / "alerj_inicio.html").read_text(encoding="utf-8"))
    assert len(noticias) == 2
    pauta = noticias[0]
    assert pauta["pauta"] and pauta["titulo"].startswith("PAUTA DE PLENÁRIO")
    assert pauta["data"] == "2026-11-02"
    assert pauta["url"] == "https://www.alerj.rj.gov.br/Visualizar/Noticia/88791"
    assert not noticias[1]["pauta"]
