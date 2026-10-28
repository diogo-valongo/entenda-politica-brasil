from datetime import date

import httpx

from epb.fontes import pauta
from tests.conftest import cliente_falso, fixture


def test_sessoes_camara_ficam_so_as_deliberativas_do_plenario():
    sessoes = pauta.sessoes_camara(fixture("camara_eventos_plenario.json")["dados"])
    assert [(s.id_externo, s.data, s.hora) for s in sessoes] == [
        ("83098", "2026-10-27", "14:14"),
        ("83108", "2026-10-28", "13:55"),
    ]
    assert sessoes[1].tipo == "Sessão Deliberativa Extraordinária Semipresencial"
    assert sessoes[1].url == "https://www.camara.leg.br/evento-legislativo/83108"


def test_itens_camara_trocam_pedido_de_urgencia_pela_proposicao():
    itens = pauta.itens_camara(fixture("camara_evento_pauta.json")["dados"])
    assert [i.titulo for i in itens] == [
        "PL 5542/2026",
        "PL 5902/2023",
        "PL 68/2025",
        "PL 4553/2025",
        "PDL 274/2026",
    ]
    pedido = itens[0]
    assert pedido.pedido_urgencia and not pedido.urgencia and pedido.regime is None
    assert "Maria da Penha" in pedido.ementa
    assert itens[2].urgencia and itens[2].relator == "Natália Bonavides (PT-RN)"
    assert itens[2].url == "https://www.camara.leg.br/propostas-legislativas/2482275"


def test_itens_camara_sem_repeticao():
    item = fixture("camara_evento_pauta.json")["dados"][1]
    assert len(pauta.itens_camara([item, item, item])) == 1


def test_senado_extrai_proposicoes_do_comunicado():
    sessoes = pauta.sessoes_senado(fixture("senado_agenda_mes.json"))
    assert len(sessoes) == 1
    s = sessoes[0]
    assert (s.casa, s.id_externo, s.data, s.hora) == ("senado", "593614", "2026-10-28", "16:00")
    assert s.tipo == "Sessão deliberativa extraordinária"
    assert [i.titulo for i in s.itens] == ["PL 5649/2026", "MPV 1375/2026"]
    assert s.comunicado.startswith("Destinada à deliberação")


def test_senado_agenda_sem_sessoes():
    assert pauta.sessoes_senado(fixture("senado_agenda_vazia.json")) == []


def test_senado_usa_materias_quando_a_pauta_vem_estruturada():
    agenda = {
        "AgendaPlenario": {
            "Sessoes": {
                "Sessao": {
                    "Data": "2026-11-03",
                    "Hora": "14:00",
                    "TipoSessao": "SESSÃO DELIBERATIVA ORDINÁRIA",
                    "CodigoSessao": "1",
                    "SituacaoSessao": "Agendada",
                    "Comunicado": "PL nº 1/2026",
                    "Materias": {
                        "Materia": [
                            {
                                "SiglaMateria": "PEC",
                                "NumeroMateria": "8",
                                "AnoMateria": "2025",
                                "Ementa": "Altera a Constituição.",
                            },
                            {"SiglaMateria": "REQ", "NumeroMateria": "10", "AnoMateria": "2026"},
                        ]
                    },
                }
            }
        }
    }
    (s,) = pauta.sessoes_senado(agenda)
    assert [(i.titulo, i.ementa) for i in s.itens] == [("PEC 8/2025", "Altera a Constituição.")]


def test_citacoes():
    assert pauta.citadas("PEC nº 8/2025 e MP 1.374/2026; de novo PEC 8/2025") == [
        ("PEC", 8, 2025),
        ("MPV", 1374, 2026),
    ]


def test_coletar_camara_busca_a_pauta_de_cada_sessao(pasta_bruto):
    pedidos = []

    def responder(req: httpx.Request) -> httpx.Response:
        pedidos.append(req.url.path)
        if req.url.path.endswith("/pauta"):
            return httpx.Response(200, json=fixture("camara_evento_pauta.json"))
        return httpx.Response(200, json=fixture("camara_eventos_plenario.json"))

    with cliente_falso(responder) as c:
        sessoes, brutos = pauta.coletar_camara(
            c, date(2026, 10, 27), date(2026, 11, 10), pasta_bruto
        )
    assert len(sessoes) == 2 and all(len(s.itens) == 5 for s in sessoes)
    assert pedidos.count("/api/v2/eventos") == 1 and len(brutos) == 3


def test_coletar_senado_pede_um_mes_por_vez_e_filtra_a_janela():
    pedidos = []

    def responder(req: httpx.Request) -> httpx.Response:
        if req.url.path.endswith("/processo.json"):
            if req.url.params["sigla"] == "MPV":
                return httpx.Response(500)
            return httpx.Response(
                200,
                json=[
                    {
                        "identificacao": "PL 5649/2026",
                        "ementa": "Apoio aos produtores.",
                        "codigoMateria": 999,
                    }
                ],
            )
        pedidos.append(req.url.path.rsplit("/", 1)[-1])
        return httpx.Response(200, json=fixture("senado_agenda_mes.json"))

    with cliente_falso(responder) as c:
        sessoes, _ = pauta.coletar_senado(c, date(2026, 10, 27), date(2026, 11, 10), None)
    assert pedidos == ["20261027.json", "20261101.json"]
    assert [s.data for s in sessoes] == ["2026-10-28"]
    pl, mpv = sessoes[0].itens
    assert pl.ementa == "Apoio aos produtores."
    assert pl.url.endswith("/materia/999")
    assert mpv.ementa is None
