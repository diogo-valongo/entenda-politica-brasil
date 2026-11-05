from datetime import date

import httpx
import pytest
from conftest import cliente_falso, fixture

from epb import votacoes
from epb.fontes import camara_votacoes, senado_votacoes
from epb.merito import e_merito


@pytest.mark.parametrize(
    ("descricao", "esperado"),
    [
        (
            "Votação nominal da Proposta de Emenda à Constituição nº 221, de 2019, em 1º turno.",
            True,
        ),
        (
            "Aprovada a Medida Provisória nº 1.370, de 2026, na forma do Projeto de Conversão.",
            True,
        ),
        (
            "Rejeitada a Subemenda Substitutiva ao Projeto de Lei Complementar nº 281, de 2019.",
            True,
        ),
        ("Aprovado o Substitutivo do Senado Federal ao Projeto de Lei nº 1.435, de 2023.", True),
        (
            "Votação nominal do Projeto de Lei Complementar nº 18, de 2021, nos termos dos "
            "pareceres, ressalvados os destaques.",
            True,
        ),
        ("Aprovado o Projeto de Lei nº 2.338, de 2023, ressalvados os destaques.", True),
        ("Votação nominal do Art. 13 do Projeto de Lei Complementar nº 114, destacado.", False),
        (
            "Votação nominal da Emenda nº 2 ao Projeto de Lei Complementar nº 18, destacada.",
            False,
        ),
        (
            "Emenda nº 8 (Substitutivo) ao PL nº 896/2023, nos termos do parecer.",
            True,
        ),
        (
            "Votação nominal da PEC nº 66/2023, nos termos do parecer, ressalvados os destaques.",
            True,
        ),
        (
            "Votação do PLV nº 12/2023 e Pressupostos Constitucionais da MPV nº 1.154/2023.",
            True,
        ),
        (
            "Projeto de Lei nº 2.384/2023 e das Emendas nºs 23 e 26, de redação.",
            True,
        ),
        (
            "Emenda Aglutinativa Substitutiva à Proposta de Emenda à Constituição nº 31.",
            True,
        ),
        (
            "Emenda nº 2.223 ao Substitutivo do Relator ao PLP nº 68/2024, destacada.",
            False,
        ),
        (
            "Dispositivos do art. 12 do Substitutivo ao PLP nº 175/2024, destacados.",
            False,
        ),
        ("Rejeitada a Emenda de Plenário ao Substitutivo. Sim: 194; Não: 207.", False),
        ("Votação nominal da Mensagem nº 25, de 2026 - Fulano (ONU).", False),
        ("Rejeitado o Requerimento. Sim: 11; Não: 387; Total: 398.", False),
        ("Aprovada a Redação Final assinada pelo relator.", False),
        ("Aprovado, em apreciação preliminar, o Parecer da Comissão Mista.", False),
        ("Aprovado o Requerimento de Urgência (Art. 155 do RICD).", False),
        ("Mantido o texto. Destaque para votação em separado da Emenda nº 3.", False),
    ],
)
def test_merito(descricao, esperado):
    assert e_merito(descricao) is esperado


def test_senado_normaliza_votacao_real():
    itens = fixture("senado_votacao.json")
    votacao, prop = senado_votacoes.normalizar(itens[0])
    assert prop.chave == "PEC-221-2019"
    assert prop.categoria == "constitucional"
    assert votacao.aprovada is True
    assert votacao.merito is True
    assert votacao.data == "2026-10-14"
    assert votacao.votos[0].voto == "Sim"
    assert votacao.votos[0].partido == "REPUBLICANOS"


def test_senado_ignora_voto_secreto_e_tipos_nao_acompanhados():
    item = dict(fixture("senado_votacao.json")[0])
    assert senado_votacoes.normalizar({**item, "votacaoSecreta": "S"}) is None
    assert senado_votacoes.normalizar({**item, "sigla": "REQ"}) is None


def test_senado_janelas_cobrem_o_periodo_sem_buracos():
    j = list(senado_votacoes.janelas(date(2026, 1, 1), date(2026, 5, 1)))
    assert j[0][0] == date(2026, 1, 1) and j[-1][1] == date(2026, 5, 1)
    assert all((b[0] - a[1]).days == 1 for a, b in zip(j, j[1:], strict=False))


def test_senado_coleta_agrupa_proposicoes():
    itens = fixture("senado_votacao.json")
    processo = fixture("senado_processo.json")

    def responder(r: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=processo if "/processo/" in r.url.path else itens)

    with cliente_falso(responder) as cliente:
        votacoes, props, _ = senado_votacoes.coletar(cliente, date(2026, 10, 1), date(2026, 10, 20))
    assert len(votacoes) == 3
    assert sorted(p.chave for p in props) == ["PEC-221-2019", "PLP-186-2026"]
    # PEC 221/2019 veio da Câmara: o autor é deputado, sem ligação com o código do Senado.
    assert props[0].autores[0]["nome"] == "Reginaldo Lopes"
    assert props[0].autores[0]["partido"] == "PT"
    assert props[0].autores[0]["casa"] is None
    # Classificação real do Senado para a PEC 221/2019 (jornada de trabalho).
    assert (
        props[0].temas_oficiais[0] == "Política Social / Trabalho e Emprego / Jornada de Trabalho"
    )
    assert props[0].temas == ["economia"]


def test_camara_monta_votacao_do_plenario():
    lote = fixture("camara_lote_ano.json")
    votacoes, props = camara_votacoes.montar(
        lote["votacoes"],
        lote["votacoesVotos"],
        lote["votacoesProposicoes"],
        lote["votacoesOrientacoes"],
    )
    # A votação de comissão fica de fora; a do requerimento entra, mas sem mérito.
    assert [v.id_externo for v in votacoes] == ["2236186-60", "2236186-52"]
    principal, requerimento = votacoes
    assert principal.proposicao == "PLP-281-2019"  # não o REQ citado junto
    assert principal.aprovada is False
    assert principal.merito is True
    assert requerimento.merito is False
    assert [v.voto for v in principal.votos] == ["Não", "Sim", "Sim"]
    assert principal.votos[0].partido == "PT"
    assert principal.orientacoes == {"Missão": "Não"}  # orientação vazia é descartada
    assert [p.chave for p in props] == ["PLP-281-2019"]
    assert props[0].ids_externos == {"camara": "2236186"}


def test_camara_escolhe_a_proposicao_citada_na_descricao():
    candidatas = [
        {"siglaTipo": "PEC", "numero": 9, "ano": 2023},
        {"siglaTipo": "PL", "numero": 1123, "ano": 2025},
    ]
    escolhida = camara_votacoes.escolher_proposicao(
        candidatas, "Aprovada a Subemenda Substitutiva ao Projeto de Lei nº 1.123, de 2025."
    )
    assert escolhida["siglaTipo"] == "PL"


def test_juntar_proposicoes_das_duas_casas():
    from epb import votacoes
    from epb.modelo import Proposicao

    cam = Proposicao(
        "PEC-221-2019", "PEC", 221, 2019, "", "constitucional", "Aguardando", {"camara": "1"}
    )
    sen = Proposicao(
        "PEC-221-2019", "PEC", 221, 2019, "Ementa", "constitucional", None, {"senado": "2"}
    )
    (junta,) = votacoes.juntar_proposicoes([cam], [sen])
    assert junta.ids_externos == {"camara": "1", "senado": "2"}
    assert junta.situacao == "Aguardando"
    assert junta.ementa == "Ementa"
    assert cam.ids_externos == {"camara": "1"}  # a original não é alterada


def test_verificar_detecta_votos_demais_e_casa_sem_dados():
    from epb import votacoes
    from epb.modelo import Votacao, Voto

    voto = Voto("1", "X", "P", "SP", "Sim")
    v = Votacao("senado", "1", "2026-10-14", "d", True, "PEC-1-2026", True, [voto] * 82)
    problemas = votacoes.verificar([v], [])
    assert any("mais votos que cadeiras" in p for p in problemas)
    assert any("camara" in p for p in problemas)
    assert any("sem proposição" in p for p in problemas)


def test_camara_autores_separa_proponentes_de_quem_so_assinou():
    def autor(nome, ordem, proponente, uri="https://dadosabertos.camara.leg.br/api/v2/deputados/"):
        return {
            "uri": f"{uri}{ordem}",
            "nome": nome,
            "tipo": "Deputado(a)",
            "ordemAssinatura": ordem,
            "proponente": proponente,
        }

    corpo = {"dados": [autor("C", 3, 0), autor("B", 2, 1), autor("A", 1, 1), autor("D", 4, 0)]}
    principais, outros = camara_votacoes.autores(corpo)
    assert [a["nome"] for a in principais] == ["A", "B"]
    assert principais[0] == {
        "nome": "A",
        "tipo": "Deputado(a)",
        "casa": "camara",
        "id": "1",
        "partido": None,
        "uf": None,
    }
    assert outros == 2


def test_camara_autor_orgao():
    corpo = {
        "dados": [
            {
                "uri": "https://dadosabertos.camara.leg.br/api/v2/orgaos/253",
                "nome": "Poder Executivo",
                "tipo": "Órgão do Poder Executivo",
                "ordemAssinatura": 1,
                "proponente": 1,
            }
        ]
    }
    (autor,), outros = camara_votacoes.autores(corpo)
    assert (autor["nome"], autor["casa"], autor["id"], outros) == ("Poder Executivo", None, None, 0)


def test_senado_autor_senador():
    processo = {
        "autoriaIniciativa": [
            {"autor": "B", "siglaTipo": "SENADOR", "ordem": 2, "codigoParlamentar": 2},
            {
                "autor": "A",
                "siglaTipo": "SENADOR",
                "cargo": "Senador",
                "ordem": 1,
                "codigoParlamentar": 5,
                "siglaPartido": "MDB",
            },
        ]
    }
    a, b = senado_votacoes.autores(processo)
    assert (a["nome"], a["casa"], a["id"], a["partido"], a["tipo"]) == (
        "A",
        "senado",
        "5",
        "MDB",
        "Senador",
    )
    assert b["nome"] == "B"


def test_juntar_poe_temas_da_camara_antes_dos_do_senado():
    from epb.modelo import Proposicao

    base = dict(
        chave="PL-1-2025", sigla="PL", numero=1, ano=2025, ementa="x", categoria="legislativa"
    )
    cam = Proposicao(
        **base, ids_externos={"camara": "1"}, temas_oficiais=["Saúde"], temas=["saude"]
    )
    sen = Proposicao(
        **base,
        ids_externos={"senado": "2"},
        temas_oficiais=["Política Social / Saúde", "Política Social / Previdência Social"],
        temas=["saude", "previdencia"],
    )
    (junta,) = votacoes.juntar_proposicoes([cam], [sen])
    assert junta.temas == ["saude", "previdencia"]
    assert cam.temas == ["saude"]  # a original não é alterada
