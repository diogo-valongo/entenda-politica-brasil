import json
from collections.abc import Callable
from pathlib import Path

import httpx
import pytest

from epb.http import Cliente

FIXTURES = Path(__file__).parent / "fixtures"


def fixture(nome: str) -> dict:
    return json.loads((FIXTURES / nome).read_text(encoding="utf-8"))


def cliente_falso(responder: Callable[[httpx.Request], httpx.Response]) -> Cliente:
    return Cliente(transport=httpx.MockTransport(responder), dormir=lambda _s: None)


@pytest.fixture
def pasta_bruto(tmp_path: Path) -> Path:
    return tmp_path / "bruto"
