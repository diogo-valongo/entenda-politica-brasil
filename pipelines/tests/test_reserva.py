import gzip
import json

import httpx
import pytest

from epb import cli, reserva


def _dados(pasta):
    pasta.mkdir(parents=True, exist_ok=True)
    (pasta / "executivo.jsonl").write_text(
        json.dumps({"sigla": "MF", "titular": {"nome": "Fulano"}}) + "\n", encoding="utf-8"
    )
    (pasta / "executivo.meta.json").write_text(
        json.dumps({"fonte": "executivo", "coletado_em": "2026-11-29T10:00:00+00:00"}),
        encoding="utf-8",
    )
    (pasta / "tse.json").write_text(
        json.dumps({"pessoas": {"camara:1": {"nascimento": "1970-01-01", "cpf": "1", "bens": []}}}),
        encoding="utf-8",
    )
    (pasta / "tse.meta.json").write_text(
        json.dumps({"coletado_em": "2026-11-28"}), encoding="utf-8"
    )
    # Câmara incompleta (sem o .meta.json): fica sem reserva.
    (pasta / "camara.jsonl").write_text("{}\n", encoding="utf-8")


def _servir(destino):
    def responder(req):
        arquivo = destino / req.url.path.rsplit("/", 1)[-1]
        if not arquivo.exists():
            return httpx.Response(404)
        return httpx.Response(200, content=arquivo.read_bytes())

    return httpx.Client(transport=httpx.MockTransport(responder))


def test_montar_tira_cpf_e_nascimento_e_pula_fonte_incompleta(tmp_path):
    _dados(tmp_path / "dados")
    indice = reserva.montar(tmp_path / "dados", tmp_path / "reserva")

    assert set(indice["fontes"]) == {"executivo", "tse"}
    assert indice["fontes"]["executivo"]["coletado_em"] == "2026-11-29T10:00:00+00:00"
    tse = json.loads(gzip.decompress((tmp_path / "reserva" / "tse.json.gz").read_bytes()))
    assert tse == {"pessoas": {"camara:1": {"bens": []}}}
    assert not (tmp_path / "reserva" / "camara.jsonl.gz").exists()


def test_usar_baixa_so_a_fonte_que_falhou_com_a_data_original(tmp_path):
    _dados(tmp_path / "dados")
    reserva.montar(tmp_path / "dados", tmp_path / "reserva")
    saida = tmp_path / "hoje"

    coletado = reserva.usar(
        "executivo", "https://site/reserva/", saida, http=_servir(tmp_path / "reserva")
    )

    assert coletado == "2026-11-29T10:00:00+00:00"
    assert sorted(p.name for p in saida.iterdir()) == ["executivo.jsonl", "executivo.meta.json"]
    linha = json.loads((saida / "executivo.jsonl").read_text(encoding="utf-8"))
    assert linha["titular"]["nome"] == "Fulano"


def test_usar_aceita_arquivo_ja_descompactado_pelo_servidor(tmp_path):
    _dados(tmp_path / "dados")
    destino = tmp_path / "reserva"
    reserva.montar(tmp_path / "dados", destino)
    for gz in destino.glob("*.gz"):
        gz.write_bytes(gzip.decompress(gz.read_bytes()))

    reserva.usar("executivo", "https://site/reserva", tmp_path / "hoje", http=_servir(destino))

    assert (tmp_path / "hoje" / "executivo.meta.json").exists()


def test_usar_falha_sem_gravar_nada_quando_nao_ha_reserva(tmp_path):
    _dados(tmp_path / "dados")
    reserva.montar(tmp_path / "dados", tmp_path / "reserva")

    with pytest.raises(LookupError):
        reserva.usar(
            "camara", "https://site/reserva", tmp_path / "hoje", http=_servir(tmp_path / "reserva")
        )
    assert not (tmp_path / "hoje").exists()


def test_cli_usar_devolve_erro_quando_o_site_nao_responde(tmp_path, capsys):
    codigo = cli.main(
        [
            "reserva",
            "usar",
            "senado",
            "--url",
            "http://127.0.0.1:9/reserva",
            "--saida",
            str(tmp_path),
        ]
    )
    assert codigo == 1
    assert "indisponível" in capsys.readouterr().err
