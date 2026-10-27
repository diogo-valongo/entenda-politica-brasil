"""Resume votacoes.jsonl sem os votos individuais, para revisar a regra de mérito
com as descrições reais (usado pelo workflow de amostras)."""

import collections
import json
import sys
from pathlib import Path

entrada, saida = Path(sys.argv[1]), Path(sys.argv[2])
linhas = [json.loads(linha) for linha in entrada.open(encoding="utf-8")]
campos = ("casa", "data", "proposicao", "merito", "descricao")
resumo = [{k: v[k] for k in campos} | {"n": len(v["votos"])} for v in linhas]
saida.write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in resumo), encoding="utf-8")
print(collections.Counter((r["casa"], r["merito"]) for r in resumo))
