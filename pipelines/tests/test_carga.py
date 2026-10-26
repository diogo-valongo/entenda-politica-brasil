"""Testes contra um PostgreSQL real. Rodam quando EPB_TEST_DATABASE_URL existe (no CI sempre)."""

import os
from pathlib import Path

import pytest
from conftest import fixture

from epb.bruto import guardar
from epb.fontes import senado

URL = os.environ.get("EPB_TEST_DATABASE_URL")
pytestmark = pytest.mark.skipif(not URL, reason="EPB_TEST_DATABASE_URL não definida")
MIGRACOES = Path(__file__).resolve().parents[2] / "db" / "migrations"


@pytest.fixture
def conn():
    import psycopg

    from epb.carga import aplicar_migracoes

    with psycopg.connect(URL, autocommit=True) as c:
        c.execute("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;")
        aplicar_migracoes(c, MIGRACOES)
        yield c


def test_carga_e_idempotente(conn, pasta_bruto):
    from epb.carga import carregar_parlamentares

    corpo = fixture("senado_lista_atual.json")
    sens = senado.extrair_senadores(corpo)
    bruto = guardar(pasta_bruto, "senado", "https://legis.senado.leg.br/x", b"{}")

    carregar_parlamentares(conn, sens, [bruto])
    carregar_parlamentares(conn, sens, [bruto])

    assert conn.execute("SELECT count(*) FROM pessoa").fetchone()[0] == 2
    assert conn.execute("SELECT count(*) FROM mandato").fetchone()[0] == 2
    assert conn.execute("SELECT count(*) FROM fonte").fetchone()[0] == 1
    linha = conn.execute(
        "SELECT p.slug, c.nome, c.uf, m.condicao FROM mandato m "
        "JOIN pessoa p ON p.id = m.pessoa_id "
        "JOIN cargo c ON c.id = m.cargo_id WHERE p.ids_externos ->> 'senado' = '990002'"
    ).fetchone()
    assert linha == ("elisa-amostra-ba", "Senador", "BA", "1º Suplente")


def test_vinculo_amoroso_e_recusado(conn):
    import psycopg

    conn.execute("INSERT INTO pessoa (slug, nome_publico) VALUES ('a', 'A'), ('b', 'B')")
    conn.execute(
        "INSERT INTO fonte (orgao, url, coletado_em, sha256, caminho_bruto) "
        "VALUES ('x', 'u', now(), repeat('0', 64), 'c')"
    )
    with pytest.raises(psycopg.errors.CheckViolation):
        conn.execute(
            "INSERT INTO vinculo (pessoa_a_id, pessoa_b_id, tipo, nivel_verificacao, revisado_por,"
            " fonte_id) VALUES (1, 2, 'namoro', 'documento_oficial', 'r', 1)"
        )
