"""Carga dos registros normalizados no PostgreSQL.

A pessoa é encontrada pelo id da fonte (ids_externos), nunca só pelo nome.
Juntar a mesma pessoa entre Câmara, Senado e TSE é tarefa da resolução de
entidades, que vem numa etapa posterior com revisão humana.
"""

from __future__ import annotations

from pathlib import Path

import psycopg
from psycopg.types.json import Jsonb

from epb.bruto import RegistroBruto
from epb.modelo import Parlamentar

ORGAOS = {
    "camara": ("Câmara dos Deputados", "CD"),
    "senado": ("Senado Federal", "SF"),
}


def aplicar_migracoes(conn: psycopg.Connection, pasta: Path) -> list[str]:
    """Aplica, em ordem, as migrações ainda não registradas. Devolve as aplicadas."""
    conn.execute(
        "CREATE TABLE IF NOT EXISTS migracao_aplicada "
        "(nome text PRIMARY KEY, aplicada_em timestamptz NOT NULL DEFAULT now())"
    )
    feitas = {r[0] for r in conn.execute("SELECT nome FROM migracao_aplicada")}
    aplicadas = []
    for arquivo in sorted(pasta.glob("*.sql")):
        if arquivo.name in feitas:
            continue
        with conn.transaction():
            conn.execute(arquivo.read_text(encoding="utf-8"))
            conn.execute("INSERT INTO migracao_aplicada (nome) VALUES (%s)", (arquivo.name,))
        aplicadas.append(arquivo.name)
    return aplicadas


def _fonte(conn: psycopg.Connection, r: RegistroBruto) -> int:
    return conn.execute(
        """INSERT INTO fonte (orgao, url, coletado_em, sha256, caminho_bruto)
           VALUES (%s, %s, %s, %s, %s)
           ON CONFLICT (sha256, url) DO UPDATE SET coletado_em = EXCLUDED.coletado_em
           RETURNING id""",
        (r.orgao, r.url, r.coletado_em, r.sha256, str(r.caminho)),
    ).fetchone()[0]


def _orgao(conn: psycopg.Connection, fonte: str) -> int:
    nome, sigla = ORGAOS[fonte]
    linha = conn.execute(
        "SELECT id FROM orgao WHERE sigla = %s AND esfera = 'federal'", (sigla,)
    ).fetchone()
    if linha:
        return linha[0]
    return conn.execute(
        "INSERT INTO orgao (nome, sigla, esfera, poder) VALUES (%s, %s, 'federal', 'legislativo') "
        "RETURNING id",
        (nome, sigla),
    ).fetchone()[0]


def _cargo(conn: psycopg.Connection, orgao_id: int, nome: str, uf: str) -> int:
    return conn.execute(
        """INSERT INTO cargo (orgao_id, nome, uf, eletivo) VALUES (%s, %s, %s, true)
           ON CONFLICT (orgao_id, nome, uf) DO UPDATE SET eletivo = true
           RETURNING id""",
        (orgao_id, nome, uf),
    ).fetchone()[0]


def _partido(conn: psycopg.Connection, sigla: str | None) -> int | None:
    if not sigla:
        return None
    return conn.execute(
        "INSERT INTO partido (sigla) VALUES (%s) ON CONFLICT (sigla) DO UPDATE SET sigla = "
        "EXCLUDED.sigla RETURNING id",
        (sigla,),
    ).fetchone()[0]


def _slug_livre(conn: psycopg.Connection, base: str) -> str:
    slug, n = base, 1
    while conn.execute("SELECT 1 FROM pessoa WHERE slug = %s", (slug,)).fetchone():
        n += 1
        slug = f"{base}-{n}"
    return slug


def _pessoa(conn: psycopg.Connection, p: Parlamentar) -> int:
    linha = conn.execute(
        "SELECT id FROM pessoa WHERE ids_externos ->> %s = %s", (p.fonte, p.id_externo)
    ).fetchone()
    if linha:
        conn.execute(
            """UPDATE pessoa SET nome_publico = %s, nome_civil = COALESCE(%s, nome_civil),
                   url_foto = COALESCE(%s, url_foto), atualizado_em = now() WHERE id = %s""",
            (p.nome_publico, p.nome_civil, p.url_foto, linha[0]),
        )
        return linha[0]
    return conn.execute(
        """INSERT INTO pessoa (slug, nome_publico, nome_civil, url_foto, ids_externos)
           VALUES (%s, %s, %s, %s, %s) RETURNING id""",
        (
            _slug_livre(conn, p.slug),
            p.nome_publico,
            p.nome_civil,
            p.url_foto,
            Jsonb({p.fonte: p.id_externo}),
        ),
    ).fetchone()[0]


def carregar_parlamentares(
    conn: psycopg.Connection, parlamentares: list[Parlamentar], brutos: list[RegistroBruto]
) -> int:
    """Carrega tudo numa transação. Devolve quantos mandatos foram gravados."""
    with conn.transaction():
        fonte_id = _fonte(conn, brutos[-1]) if brutos else None
        for r in brutos[:-1]:
            _fonte(conn, r)
        for p in parlamentares:
            orgao_id = _orgao(conn, p.fonte)
            cargo_id = _cargo(conn, orgao_id, p.cargo, p.uf)
            partido_id = _partido(conn, p.partido)
            pessoa_id = _pessoa(conn, p)
            conn.execute(
                """INSERT INTO mandato (pessoa_id, cargo_id, inicio, fim, partido_id, fonte_id,
                                        condicao)
                   VALUES (%s, %s, %s, %s, %s, %s, %s)
                   ON CONFLICT (pessoa_id, cargo_id, inicio) DO UPDATE
                   SET fim = EXCLUDED.fim, fonte_id = EXCLUDED.fonte_id,
                       condicao = EXCLUDED.condicao""",
                (
                    pessoa_id,
                    cargo_id,
                    p.inicio_mandato,
                    p.fim_mandato,
                    partido_id,
                    fonte_id,
                    p.extras.get("participacao"),
                ),
            )
    return len(parlamentares)
