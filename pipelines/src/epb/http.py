"""Cliente HTTP com identificação própria, novas tentativas e respeito a limites."""

from __future__ import annotations

import time

import httpx

USER_AGENT = (
    "EntendaPoliticaBrasil/0.1 (coletor de dados abertos; "
    "+https://github.com/diogo-valongo/entenda-politica-brasil)"
)
REPETIR_STATUS = {429, 500, 502, 503, 504}


class Cliente:
    def __init__(
        self,
        tentativas: int = 4,
        espera_inicial: float = 2.0,
        transport: httpx.BaseTransport | None = None,
        dormir=time.sleep,
    ) -> None:
        self.tentativas = tentativas
        self.espera_inicial = espera_inicial
        self._dormir = dormir
        self._http = httpx.Client(
            headers={"User-Agent": USER_AGENT, "Accept": "application/json"},
            timeout=30.0,
            follow_redirects=True,
            transport=transport,
        )

    def get(self, url: str, params: dict | None = None) -> httpx.Response:
        espera = self.espera_inicial
        for tentativa in range(1, self.tentativas + 1):
            try:
                resposta = self._http.get(url, params=params)
            except httpx.TransportError:
                if tentativa == self.tentativas:
                    raise
            else:
                if resposta.status_code not in REPETIR_STATUS or tentativa == self.tentativas:
                    resposta.raise_for_status()
                    return resposta
                retry_after = resposta.headers.get("Retry-After")
                if retry_after and retry_after.isdigit():
                    espera = max(espera, float(retry_after))
            self._dormir(espera)
            espera *= 2
        raise RuntimeError("inalcançável")

    def fechar(self) -> None:
        self._http.close()

    def __enter__(self) -> Cliente:
        return self

    def __exit__(self, *_exc) -> None:
        self.fechar()
