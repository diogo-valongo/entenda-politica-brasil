"""Confere ao vivo as limitações das fontes que o plano marcou como "verificar".

Gera um relatório em Markdown. No GitHub Actions, ele vai para o resumo do job.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import date, timedelta

from epb.fontes import camara, senado
from epb.http import Cliente


def _checar(nome: str, funcao: Callable[[], str]) -> str:
    try:
        return f"| {nome} | ok | {funcao()} |"
    except Exception as erro:  # o relatório deve sair mesmo com uma fonte fora do ar
        return f"| {nome} | erro | {type(erro).__name__}: {erro} |"


def votos_recentes_camara(cliente: Cliente, hoje: date, max_votacoes: int = 15) -> str:
    """Relatos indicam que /votacoes/{id}/votos volta vazio para votações recentes.

    Votações simbólicas não têm votos individuais, então o que importa é se
    alguma votação recente tem votos nominais.
    """
    lista = camara.votacoes_recentes(cliente, hoje - timedelta(days=60), hoje)
    consultadas = lista[:max_votacoes]
    com_votos = [v["id"] for v in consultadas if camara.votos(cliente, v["id"])]
    return (
        f"{len(lista)} votações nos últimos 60 dias; das {len(consultadas)} mais recentes, "
        f"{len(com_votos)} têm votos individuais"
        + (f" (ex.: {com_votos[0]})" if com_votos else ". Usar os arquivos anuais de votos.")
    )


def relatorio(cliente: Cliente, hoje: date | None = None) -> str:
    hoje = hoje or date.today()
    linhas = [
        "## Verificação das fontes oficiais",
        "",
        f"Executado em {hoje.isoformat()}.",
        "",
        "| Verificação | Resultado | Detalhe |",
        "|---|---|---|",
        _checar(
            "Câmara: deputados em exercício",
            lambda: f"{len(camara.coletar_deputados(cliente)[0])} deputados",
        ),
        _checar("Câmara: votos nominais recentes", lambda: votos_recentes_camara(cliente, hoje)),
        _checar(
            "Senado: senadores em exercício",
            lambda: f"{len(senado.coletar_senadores(cliente)[0])} senadores",
        ),
    ]
    return "\n".join(linhas) + "\n"
