"""Reserva da última coleta boa de cada fonte, guardada no próprio site publicado.

As APIs oficiais caem com frequência (a da Câmara dá 504, o SIORG some por horas). Para
o site não parar por isso, cada publicação leva em /reserva/ uma cópia compactada dos
dados que ele já mostra. Na geração seguinte, se uma fonte falhar, só aquela fonte usa
a cópia, que mantém a data da coleta original (o site mostra "coletado em").

A cópia leva só o que o site publica: os campos de REMOVER (como o CPF, que serve apenas
para cruzar as fontes, e a data de nascimento) saem antes de gravar, e montar() se recusa
a gravar se algum deles sobrar. Nada disso fica no repositório.
"""

from __future__ import annotations

import gzip
import json
from datetime import UTC, datetime
from pathlib import Path

import httpx

# Arquivos de cada fonte em pipelines/dados/normalizado. A pauta fica de fora de propósito:
# ela vale para os próximos 14 dias, e uma pauta velha engana mais do que nenhuma.
ARQUIVOS: dict[str, list[str]] = {
    "camara": ["camara.jsonl", "camara.meta.json"],
    "senado": ["senado.jsonl", "senado.meta.json"],
    "votacoes": ["votacoes.jsonl", "proposicoes.jsonl", "votacoes.meta.json"],
    "despesas": ["despesas.json", "despesas.meta.json"],
    "emendas": ["emendas.json", "emendas.meta.json"],
    "executivo": ["executivo.jsonl", "executivo.meta.json"],
    "tse": ["tse.json", "tse.meta.json"],
    "estado-rj": ["estado-rj.json"],
}

# Campos que o site não mostra e que não podem ir para a cópia pública.
REMOVER = frozenset({"cpf", "nascimento"})

# Cloudflare Pages aceita até 25 MiB por arquivo; acima disso a fonte fica sem reserva.
LIMITE_BYTES = 24 * 1024 * 1024


def _limpar(valor):
    if isinstance(valor, dict):
        return {k: _limpar(v) for k, v in valor.items() if k not in REMOVER}
    if isinstance(valor, list):
        return [_limpar(v) for v in valor]
    return valor


def _chaves(valor) -> set[str]:
    if isinstance(valor, dict):
        return set(valor) | {c for v in valor.values() for c in _chaves(v)}
    if isinstance(valor, list):
        return {c for v in valor for c in _chaves(v)}
    return set()


def _ler(caminho: Path) -> list:
    texto = caminho.read_text(encoding="utf-8")
    if caminho.suffix == ".jsonl":
        return [json.loads(linha) for linha in texto.splitlines() if linha.strip()]
    return [json.loads(texto)]


def _escrever(nome: str, itens: list) -> bytes:
    if nome.endswith(".jsonl"):
        texto = "".join(json.dumps(i, ensure_ascii=False) + "\n" for i in itens)
    else:
        texto = json.dumps(itens[0], ensure_ascii=False)
    return texto.encode("utf-8")


def montar(dados: Path, destino: Path) -> dict:
    """Grava em destino/ a cópia limpa e compactada de cada fonte completa e um índice."""
    destino.mkdir(parents=True, exist_ok=True)
    indice: dict = {"gerado_em": datetime.now(UTC).isoformat(), "fontes": {}}
    for fonte, nomes in ARQUIVOS.items():
        if not all((dados / n).exists() for n in nomes):
            continue
        conteudos = {}
        for nome in nomes:
            itens = [_limpar(i) for i in _ler(dados / nome)]
            sobrou = _chaves(itens) & REMOVER
            if sobrou:  # não deveria acontecer; é a trava contra um descuido futuro
                raise ValueError(f"{nome}: campos proibidos na reserva: {sorted(sobrou)}")
            conteudos[nome] = gzip.compress(_escrever(nome, itens), mtime=0)
        if any(len(c) > LIMITE_BYTES for c in conteudos.values()):
            continue
        for nome, corpo in conteudos.items():
            (destino / f"{nome}.gz").write_bytes(corpo)
        meta = next((n for n in nomes if n.endswith(".meta.json")), None)
        coletado = None
        if meta:
            coletado = json.loads((dados / meta).read_text(encoding="utf-8")).get("coletado_em")
        indice["fontes"][fonte] = {"arquivos": nomes, "coletado_em": coletado}
    (destino / "indice.json").write_text(
        json.dumps(indice, ensure_ascii=False, indent=1), encoding="utf-8"
    )
    return indice


def usar(fonte: str, url: str, saida: Path, http: httpx.Client | None = None) -> str | None:
    """Baixa a reserva de uma fonte do site publicado para saida/. Devolve a data da coleta."""
    base = url.rstrip("/")
    cliente = http or httpx.Client(timeout=60.0, follow_redirects=True)
    try:
        r = cliente.get(f"{base}/indice.json")
        r.raise_for_status()
        info = r.json()["fontes"].get(fonte)
        if not info:
            raise LookupError(f"o site publicado não tem reserva de {fonte}")
        corpos = {}
        for nome in info["arquivos"]:
            r = cliente.get(f"{base}/{nome}.gz")
            r.raise_for_status()
            # Se o servidor já descompactou no caminho (Content-Encoding), usa como veio.
            corpos[nome] = gzip.decompress(r.content) if r.content[:2] == b"\x1f\x8b" else r.content
            _ler_bytes(nome, corpos[nome])  # confere que é JSON válido antes de gravar
    finally:
        if http is None:
            cliente.close()
    saida.mkdir(parents=True, exist_ok=True)
    for nome, corpo in corpos.items():
        (saida / nome).write_bytes(corpo)
    return info.get("coletado_em")


def _ler_bytes(nome: str, corpo: bytes) -> None:
    texto = corpo.decode("utf-8")
    if nome.endswith(".jsonl"):
        for linha in texto.splitlines():
            if linha.strip():
                json.loads(linha)
    else:
        json.loads(texto)
