"""Linha de comando dos coletores.

epb coletar camara --bruto dados/bruto --saida dados/normalizado
epb coletar senado --db "$DATABASE_URL"
epb migrar --db "$DATABASE_URL"
epb verificar-fontes
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

from epb import sanidade
from epb.fontes import camara, senado
from epb.http import Cliente

RAIZ = Path(__file__).resolve().parents[3]
MIGRACOES = RAIZ / "db" / "migrations"

FONTES = {
    "camara": (camara.coletar_deputados, sanidade.FAIXA_DEPUTADOS),
    "senado": (senado.coletar_senadores, sanidade.FAIXA_SENADORES),
}


def _coletar(args: argparse.Namespace) -> int:
    coletar, faixa = FONTES[args.fonte]
    with Cliente() as cliente:
        parlamentares, brutos = coletar(cliente, Path(args.bruto))

    problemas = sanidade.verificar(parlamentares, faixa)
    print(f"{args.fonte}: {len(parlamentares)} registros, {len(brutos)} respostas guardadas")
    if problemas:
        for p in problemas:
            print(f"  sanidade: {p}", file=sys.stderr)
        print("Coleta não carregada por falha nos testes de sanidade.", file=sys.stderr)
        return 1

    if args.saida:
        saida = Path(args.saida)
        saida.mkdir(parents=True, exist_ok=True)
        arquivo = saida / f"{args.fonte}.jsonl"
        with arquivo.open("w", encoding="utf-8") as f:
            for p in parlamentares:
                f.write(json.dumps(p.como_dict(), ensure_ascii=False) + "\n")
        # O site mostra a data da coleta e o link de cada resposta original.
        meta = {
            "fonte": args.fonte,
            "coletado_em": brutos[-1].coletado_em.isoformat() if brutos else None,
            "urls": [b.url for b in brutos],
            "sha256": [b.sha256 for b in brutos],
        }
        (saida / f"{args.fonte}.meta.json").write_text(
            json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        print(f"  normalizado em {arquivo}")

    if args.db:
        import psycopg

        from epb.carga import carregar_parlamentares

        with psycopg.connect(args.db) as conn:
            n = carregar_parlamentares(conn, parlamentares, brutos)
        print(f"  {n} mandatos carregados no banco")
    return 0


def _migrar(args: argparse.Namespace) -> int:
    import psycopg

    from epb.carga import aplicar_migracoes

    with psycopg.connect(args.db) as conn:
        aplicadas = aplicar_migracoes(conn, MIGRACOES)
    print(f"migrações aplicadas: {', '.join(aplicadas) or 'nenhuma pendente'}")
    return 0


def _verificar(args: argparse.Namespace) -> int:
    from epb.verificar_fontes import relatorio

    with Cliente() as cliente:
        texto = relatorio(cliente)
    print(texto)
    resumo = os.environ.get("GITHUB_STEP_SUMMARY")
    if resumo:
        with open(resumo, "a", encoding="utf-8") as f:
            f.write(texto)
    return 1 if "| erro |" in texto else 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="epb")
    sub = parser.add_subparsers(dest="comando", required=True)

    c = sub.add_parser("coletar", help="coleta uma fonte, valida e grava")
    c.add_argument("fonte", choices=sorted(FONTES))
    c.add_argument("--bruto", default="dados/bruto", help="pasta das respostas originais")
    c.add_argument("--saida", help="pasta para o JSONL normalizado")
    c.add_argument("--db", default=os.environ.get("DATABASE_URL"))
    c.set_defaults(funcao=_coletar)

    m = sub.add_parser("migrar", help="aplica db/migrations")
    m.add_argument("--db", default=os.environ.get("DATABASE_URL"), required=False)
    m.set_defaults(funcao=_migrar)

    v = sub.add_parser("verificar-fontes", help="confere limitações das APIs ao vivo")
    v.set_defaults(funcao=_verificar)

    args = parser.parse_args(argv)
    if args.comando == "migrar" and not args.db:
        parser.error("informe --db ou DATABASE_URL")
    return args.funcao(args)


if __name__ == "__main__":
    sys.exit(main())
