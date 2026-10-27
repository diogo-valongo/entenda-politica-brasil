"""Texto integral de uma proposição na Câmara, para os resumos em linguagem simples.

O PDF em urlInteiroTeor é o texto como foi apresentado; substitutivos aprovados
depois não entram. O site avisa isso ao lado do resumo.
"""

from __future__ import annotations

import httpx

from epb.fontes.camara_votacoes import API
from epb.http import Cliente
from epb.resumos import MAX_PDF, TextoOficial


def texto_oficial(cliente: Cliente, id_proposicao: str) -> TextoOficial:
    dados = cliente.get(f"{API}/proposicoes/{id_proposicao}").json()["dados"]
    texto = TextoOficial(
        url_texto=dados.get("urlInteiroTeor") or None,
        ementa_detalhada=dados.get("ementaDetalhada") or None,
        indexacao=dados.get("keywords") or None,
    )
    if texto.url_texto:
        try:
            resposta = cliente.get(texto.url_texto)
        except httpx.HTTPError:
            return texto
        e_pdf = resposta.content[:5] == b"%PDF-"
        if e_pdf and len(resposta.content) <= MAX_PDF:
            texto.pdf = resposta.content
    return texto
