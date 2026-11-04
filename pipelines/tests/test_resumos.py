import json
from pathlib import Path
from types import SimpleNamespace

import httpx
import pytest
from conftest import cliente_falso

from epb import resumos
from epb.fontes import camara_textos
from epb.modelo import Proposicao


def prop(ementa="Altera a Lei nº 8.069, de 13 de julho de 1990.", chave="PL-10-2025"):
    return Proposicao(
        chave=chave,
        sigla="PL",
        numero=10,
        ano=2025,
        ementa=ementa,
        categoria="legislativa",
        ids_externos={"camara": "123"},
    )


RESPOSTA_OK = {
    "em_uma_frase": "Muda o Estatuto da Criança e do Adolescente.",
    "o_que_muda": ["Cria uma regra nova para escolas.", " "],
    "quem_e_afetado": "Crianças, famílias e escolas.",
    "termos": [{"termo": "Estatuto", "explicacao": "Lei que reúne regras sobre um tema."}],
}


class IaFalsa:
    """Imita client.beta.messages.create e guarda o pedido."""

    def __init__(self, dados, stop_reason="end_turn"):
        self.pedidos = []
        self._resposta = SimpleNamespace(
            stop_reason=stop_reason,
            model="claude-opus-5-5",
            content=[
                SimpleNamespace(type="thinking", thinking=""),
                SimpleNamespace(type="text", text=json.dumps(dados)),
            ],
        )
        self.beta = SimpleNamespace(messages=SimpleNamespace(create=self._create))

    def _create(self, **pedido):
        self.pedidos.append(pedido)
        return self._resposta


def test_resumir_monta_pedido_e_registro():
    ia = IaFalsa(RESPOSTA_OK)
    texto = resumos.TextoOficial(url_texto="https://exemplo/teor.pdf", pdf=b"%PDF-1.4 x")
    r = resumos.resumir(ia, prop(), texto)

    pedido = ia.pedidos[0]
    assert pedido["model"] == resumos.MODELO
    assert pedido["output_config"]["format"]["schema"] == resumos.ESQUEMA
    assert pedido["fallbacks"] == "default"
    conteudo = pedido["messages"][0]["content"]
    assert conteudo[0]["type"] == "document"
    assert "Ementa oficial: Altera a Lei" in conteudo[1]["text"]

    assert r["o_que_muda"] == ["Cria uma regra nova para escolas."]
    assert r["base"] == "texto_integral"
    assert r["ementa"] == prop().ementa
    assert r["impressao"] == resumos.impressao(prop(), texto)


def test_sem_pdf_resume_so_a_ementa():
    ia = IaFalsa(RESPOSTA_OK)
    r = resumos.resumir(ia, prop(), resumos.TextoOficial())
    assert r["base"] == "ementa"
    assert [c["type"] for c in ia.pedidos[0]["messages"][0]["content"]] == ["text"]


@pytest.mark.parametrize(
    ("dados", "stop_reason"),
    [
        (RESPOSTA_OK, "refusal"),
        (RESPOSTA_OK, "max_tokens"),
        ({**RESPOSTA_OK, "o_que_muda": []}, "end_turn"),
        ({**RESPOSTA_OK, "em_uma_frase": "palavra " * 60}, "end_turn"),
    ],
)
def test_recusa_resposta_inutil(dados, stop_reason):
    with pytest.raises(ValueError):
        resumos.resumir(IaFalsa(dados, stop_reason), prop(), resumos.TextoOficial())


def test_pendentes_refaz_quando_a_ementa_muda():
    feito = {"PL-10-2025": {"ementa": prop().ementa}}
    nova = prop(ementa="Outra ementa.")
    sem_ementa = prop(ementa=" ", chave="PL-11-2025")
    assert resumos.pendentes([prop(), sem_ementa], feito) == []
    assert resumos.pendentes([nova], feito) == [nova]


def test_gravar_e_ler(tmp_path):
    arquivo = tmp_path / "content" / "resumos.json"
    resumos.gravar(arquivo, {"PL-2-2025": {"a": 1}, "PEC-1-2025": {"b": 2}})
    assert list(resumos.ler(arquivo)) == ["PEC-1-2025", "PL-2-2025"]
    assert resumos.ler(tmp_path / "nao-existe.json") == {}


def test_texto_oficial_baixa_o_pdf():
    def responder(req: httpx.Request) -> httpx.Response:
        if req.url.path.endswith("/proposicoes/123"):
            dados = {
                "urlInteiroTeor": "https://www.camara.leg.br/teor/123.pdf",
                "ementaDetalhada": "Detalhe.",
                "keywords": "escola, criança",
            }
            return httpx.Response(200, json={"dados": dados})
        return httpx.Response(200, content=b"%PDF-1.7 conteudo")

    texto = camara_textos.texto_oficial(cliente_falso(responder), "123")
    assert texto.pdf == b"%PDF-1.7 conteudo"
    assert texto.ementa_detalhada == "Detalhe."
    assert texto.indexacao == "escola, criança"


def test_texto_oficial_sem_pdf_valido():
    def responder(req: httpx.Request) -> httpx.Response:
        if req.url.path.endswith("/proposicoes/123"):
            return httpx.Response(200, json={"dados": {"urlInteiroTeor": "https://x/teor"}})
        return httpx.Response(404)

    texto = camara_textos.texto_oficial(cliente_falso(responder), "123")
    assert texto.url_texto == "https://x/teor"
    assert texto.pdf is None


class Execucao:
    """Imita subprocess.run para `claude -p` e guarda o comando."""

    def __init__(self, saida: dict):
        self.saida = saida
        self.chamadas = []

    def __call__(self, comando, cwd, **_kw):
        self.chamadas.append((comando, sorted(p.name for p in Path(cwd).iterdir())))
        return SimpleNamespace(stdout=json.dumps(self.saida), stderr="")


def test_claude_code_le_o_pdf_e_usa_a_saida_estruturada():
    executar = Execucao({"is_error": False, "structured_output": RESPOSTA_OK})
    texto = resumos.TextoOficial(url_texto="https://x/teor.pdf", pdf=b"%PDF-1.4 x")
    r = resumos.resumir_com_claude_code(prop(), texto, executar)

    comando, arquivos = executar.chamadas[0]
    assert arquivos == ["texto.pdf"]
    assert "texto.pdf" in comando[2]
    assert json.loads(comando[comando.index("--json-schema") + 1]) == resumos.ESQUEMA
    assert comando[comando.index("--tools") + 1] == "Read"
    assert r["base"] == "texto_integral"
    assert r["modelo"] == resumos.MODELO


def test_claude_code_com_erro():
    executar = Execucao({"is_error": True, "result": "limite atingido"})
    with pytest.raises(ValueError, match="limite atingido"):
        resumos.resumir_com_claude_code(prop(), resumos.TextoOficial(), executar)


def test_pendentes_comeca_pelas_votadas_mais_recentemente():
    antiga, nova, sem_votacao = (
        prop(chave="PL-1-2020"),
        prop(chave="PL-2-2020"),
        prop(chave="PL-3-2020"),
    )
    linhas = [
        json.dumps({"proposicao": "PL-1-2020", "data": "2025-03-01"}),
        json.dumps({"proposicao": "PL-2-2020", "data": "2024-01-01"}),
        json.dumps({"proposicao": "PL-2-2020", "data": "2026-10-20"}),
        "",
    ]
    datas = resumos.ultimas_votacoes(linhas)
    assert datas == {"PL-1-2020": "2025-03-01", "PL-2-2020": "2026-10-20"}
    fila = resumos.pendentes([antiga, sem_votacao, nova], {}, datas)
    assert [p.chave for p in fila] == ["PL-2-2020", "PL-1-2020", "PL-3-2020"]


def test_esquema_pede_tema_principal_da_lista_do_site():
    from epb.temas import TEMAS

    assert resumos.ESQUEMA["properties"]["tema_principal"]["enum"] == list(TEMAS)
    assert "tema_principal" in resumos.ESQUEMA["required"]
    assert "saude (Saúde)" in resumos.SISTEMA


def test_resumos_antigos_ganham_tema_sem_pdf():
    antigos = {
        "PL-1-2025": {
            "ementa": "Dispõe sobre vacinas.",
            "em_uma_frase": "Cria regras.",
            "o_que_muda": ["a"],
        },
        "PL-2-2025": {"ementa": "x", "tema_principal": "saude"},
    }
    assert resumos.sem_tema(antigos) == ["PL-1-2025"]
    executar = Execucao({"is_error": False, "structured_output": {"tema_principal": "saude"}})
    tema = resumos.classificar_com_claude_code(
        "PL-1-2025", antigos["PL-1-2025"], ["Saúde"], executar
    )
    assert tema == "saude"
    comando, arquivos = executar.chamadas[0]
    assert arquivos == []
    assert "Classificação oficial: Saúde" in comando[2]
    assert comando[comando.index("--tools") + 1] == ""


def test_tema_fora_da_lista_e_recusado():
    executar = Execucao({"is_error": False, "structured_output": {"tema_principal": "outro"}})
    with pytest.raises(ValueError, match="tema inválido"):
        resumos.classificar_com_claude_code("PL-1-2025", {}, [], executar)
