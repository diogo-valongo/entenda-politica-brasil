"""Resumos em linguagem simples das proposições, gerados com o Claude.

Dois caminhos: a API (ANTHROPIC_API_KEY, cobrada por uso) ou o Claude Code em
modo não interativo com o token de uma assinatura Claude (CLAUDE_CODE_OAUTH_TOKEN,
gerado por `claude setup-token`), que gasta o limite do plano e tem prioridade.

Os resumos ficam em content/resumos/projetos.json, no repositório: cada um é
gerado uma vez, revisável no histórico do git, e só é refeito quando a ementa
ou o texto oficial mudam (campo "impressao"). O site mostra o resumo ao lado
do texto oficial, com aviso de que foi gerado por IA.
"""

from __future__ import annotations

import base64
import hashlib
import json
import os
import subprocess
import tempfile
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

from epb.modelo import Proposicao
from epb.temas import TEMAS

MODELO = "claude-opus-5-5"
# Mude quando o prompt ou o esquema mudarem: todos os resumos são refeitos aos poucos.
VERSAO_PROMPT = "1"
MAX_PDF = 10 * 1024 * 1024  # PDFs maiores ficam só com a ementa

LISTA_TEMAS = "; ".join(f"{id_} ({nome})" for id_, nome in TEMAS.items())

SISTEMA = (
    """\
Você escreve para o site Entenda Política Brasil, que explica a política para quem \
não está acostumado com ela. Sua tarefa é resumir uma proposição do Congresso Nacional \
(projeto de lei, PEC, medida provisória etc.) em português do dia a dia, para alguém que \
estudou até o ensino fundamental.

Regras:
- Diga só o que está no texto recebido. Não invente efeitos, números ou prazos.
- Seja neutro. Não diga se a proposta é boa ou ruim, nem quem ganha ou perde politicamente.
- Frases curtas, voz ativa, palavras comuns. Troque juridiquês por palavras simples \
("altera a Lei nº 8.069" vira "muda o Estatuto da Criança e do Adolescente").
- Se precisar usar um termo técnico, explique-o no campo "termos".
- Se o texto for só uma ementa curta, resuma o que der e não preencha lacunas com suposições.
- Se o texto mudar várias leis, junte as mudanças por tema e fique nas mais importantes.

Campos:
- em_uma_frase: o que a proposta faz, em até 30 palavras.
- o_que_muda: de 1 a 5 itens, cada um com uma mudança concreta, em até 25 palavras.
- quem_e_afetado: quem sente a mudança no dia a dia, em até 30 palavras. Se o texto \
não deixar claro, escreva "O texto não deixa claro quem é afetado."
- termos: de 0 a 4 termos difíceis que aparecem no resumo ou no texto oficial, cada um \
com uma explicação de até 20 palavras.
- tema_principal: o assunto principal da proposta para o cidadão, um destes ids: \
"""
    + LISTA_TEMAS
    + """. Escolha pelo efeito maior no dia a dia, não pela lei que o texto altera."""
)

ESQUEMA = {
    "type": "object",
    "properties": {
        "em_uma_frase": {"type": "string"},
        "o_que_muda": {"type": "array", "items": {"type": "string"}},
        "quem_e_afetado": {"type": "string"},
        "termos": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {"termo": {"type": "string"}, "explicacao": {"type": "string"}},
                "required": ["termo", "explicacao"],
                "additionalProperties": False,
            },
        },
        "tema_principal": {"type": "string", "enum": list(TEMAS)},
    },
    "required": ["em_uma_frase", "o_que_muda", "quem_e_afetado", "termos", "tema_principal"],
    "additionalProperties": False,
}


@dataclass
class TextoOficial:
    """O que a fonte oficial oferece para resumir, além da ementa."""

    url_texto: str | None = None
    pdf: bytes | None = None
    ementa_detalhada: str | None = None
    indexacao: str | None = None


def impressao(p: Proposicao, texto: TextoOficial) -> str:
    base = "\n".join([VERSAO_PROMPT, p.ementa.strip(), texto.url_texto or ""])
    return hashlib.sha256(base.encode()).hexdigest()[:16]


def ler(arquivo: Path) -> dict:
    if not arquivo.exists():
        return {}
    return json.loads(arquivo.read_text(encoding="utf-8")).get("resumos", {})


def gravar(arquivo: Path, resumos: dict) -> None:
    arquivo.parent.mkdir(parents=True, exist_ok=True)
    corpo = {
        "aviso": (
            "Resumos gerados automaticamente pela API do Claude a partir dos textos oficiais. "
            "Gerados por epb resumir-projetos; corrija à mão quando preciso e mantenha "
            "o campo impressao."
        ),
        "resumos": dict(sorted(resumos.items())),
    }
    arquivo.write_text(json.dumps(corpo, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def pendentes(
    proposicoes: list[Proposicao], resumos: dict, ultima_votacao: dict[str, str] | None = None
) -> list[Proposicao]:
    """Sem resumo, ou com resumo de outra ementa; as votadas mais recentemente primeiro.

    Mudança só no texto integral é vista depois.
    """
    fila = [
        p
        for p in proposicoes
        if p.ementa.strip()
        and (p.chave not in resumos or resumos[p.chave].get("ementa") != p.ementa.strip())
    ]
    datas = ultima_votacao or {}
    return sorted(fila, key=lambda p: (datas.get(p.chave, ""), p.ano, p.numero), reverse=True)


def ultimas_votacoes(linhas: list[str]) -> dict[str, str]:
    """Data da votação mais recente de cada proposição, a partir de votacoes.jsonl."""
    datas: dict[str, str] = {}
    for linha in linhas:
        if linha.strip():
            v = json.loads(linha)
            datas[v["proposicao"]] = max(datas.get(v["proposicao"], ""), v["data"])
    return datas


def montar_conteudo(p: Proposicao, texto: TextoOficial) -> list[dict]:
    partes = [
        f"Proposição: {p.sigla} {p.numero}/{p.ano}",
        f"Ementa oficial: {p.ementa.strip()}",
    ]
    if texto.ementa_detalhada:
        partes.append(f"Ementa detalhada: {texto.ementa_detalhada.strip()}")
    if texto.indexacao:
        partes.append(f"Palavras-chave da Câmara: {texto.indexacao.strip()}")
    if texto.pdf:
        partes.append("O texto integral, como apresentado, está no PDF anexo.")
    partes.append("Resuma esta proposição seguindo as regras.")
    conteudo: list[dict] = []
    if texto.pdf:
        conteudo.append(
            {
                "type": "document",
                "source": {
                    "type": "base64",
                    "media_type": "application/pdf",
                    "data": base64.b64encode(texto.pdf).decode(),
                },
            }
        )
    conteudo.append({"type": "text", "text": "\n\n".join(partes)})
    return conteudo


def validar(dados: dict) -> list[str]:
    problemas = []
    if not dados.get("em_uma_frase", "").strip():
        problemas.append("em_uma_frase vazia")
    elif len(dados["em_uma_frase"].split()) > 45:
        problemas.append("em_uma_frase longa demais")
    if not 1 <= len(dados.get("o_que_muda", [])) <= 6:
        problemas.append("o_que_muda fora de 1 a 6 itens")
    if not dados.get("quem_e_afetado", "").strip():
        problemas.append("quem_e_afetado vazio")
    return problemas


def _registro(p: Proposicao, texto: TextoOficial, dados: dict, modelo: str) -> dict:
    problemas = validar(dados)
    if problemas:
        raise ValueError("; ".join(problemas))
    return {
        "em_uma_frase": dados["em_uma_frase"].strip(),
        "o_que_muda": [x.strip() for x in dados["o_que_muda"] if x.strip()],
        "quem_e_afetado": dados["quem_e_afetado"].strip(),
        "termos": dados["termos"],
        **(
            {"tema_principal": dados["tema_principal"]}
            if dados.get("tema_principal") in TEMAS
            else {}
        ),
        "ementa": p.ementa.strip(),
        "base": "texto_integral" if texto.pdf else "ementa",
        "url_texto": texto.url_texto,
        "modelo": modelo,
        "gerado_em": datetime.now(UTC).date().isoformat(),
        "impressao": impressao(p, texto),
    }


def resumir(cliente_ia, p: Proposicao, texto: TextoOficial) -> dict:
    """Uma chamada à API. Levanta ValueError quando a resposta não serve."""
    resposta = cliente_ia.beta.messages.create(
        model=MODELO,
        max_tokens=16000,
        system=SISTEMA,
        messages=[{"role": "user", "content": montar_conteudo(p, texto)}],
        output_config={"effort": "medium", "format": {"type": "json_schema", "schema": ESQUEMA}},
        # Se um filtro de segurança recusar por engano, a API tenta de novo em outro modelo.
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
    )
    if resposta.stop_reason != "end_turn":
        raise ValueError(f"resposta interrompida ({resposta.stop_reason})")
    texto_json = next(b.text for b in resposta.content if b.type == "text")
    return _registro(p, texto, json.loads(texto_json), resposta.model)


def resumir_com_claude_code(p: Proposicao, texto: TextoOficial, executar=subprocess.run) -> dict:
    """Uma execução de `claude -p` numa pasta temporária, só com a ferramenta Read para o PDF."""
    with tempfile.TemporaryDirectory() as pasta:
        conteudo = montar_conteudo(p, TextoOficial(**{**texto.__dict__, "pdf": None}))
        pedido = conteudo[-1]["text"]
        if texto.pdf:
            (Path(pasta) / "texto.pdf").write_bytes(texto.pdf)
            pedido = pedido.replace(
                "Resuma esta proposição",
                "O texto integral, como apresentado, está em texto.pdf nesta pasta: leia-o "
                "com a ferramenta Read antes de resumir.\n\nResuma esta proposição",
            )
        dados = _claude_code(pedido, SISTEMA, ESQUEMA, pasta, executar, ferramentas="Read")
    return _registro(p, texto, dados, MODELO)


def _claude_code(
    pedido: str, sistema: str, esquema: dict, pasta: str, executar, ferramentas: str = ""
) -> dict:
    """Roda `claude -p` com saída estruturada e devolve o JSON pedido."""
    comando = [
        "claude", "-p", pedido,
        "--model", MODELO,
        "--system-prompt", sistema,
        "--output-format", "json",
        "--json-schema", json.dumps(esquema),
        "--tools", ferramentas,
        "--allowedTools", ferramentas,
        "--no-session-persistence",
    ]  # fmt: skip
    # Sem a chave da API no ambiente, o Claude Code usa o token da assinatura.
    ambiente = {k: v for k, v in os.environ.items() if k != "ANTHROPIC_API_KEY"}
    saida = executar(comando, cwd=pasta, env=ambiente, capture_output=True, text=True, timeout=600)
    try:
        resultado = json.loads(saida.stdout)
    except json.JSONDecodeError as erro:
        raise ValueError(f"saída inesperada do Claude Code: {saida.stderr[-300:]}") from erro
    if resultado.get("is_error") or not resultado.get("structured_output"):
        raise ValueError(f"Claude Code falhou: {str(resultado.get('result'))[:300]}")
    return resultado["structured_output"]


# --- Tema dos resumos antigos -------------------------------------------------
# Resumos feitos antes do campo tema_principal ganham o tema numa chamada curta,
# só com o próprio resumo (sem PDF), sem refazer o texto já revisado.

SISTEMA_TEMA = (
    "Você classifica proposições do Congresso Nacional para o site Entenda Política Brasil. "
    "Escolha o assunto principal da proposta para o cidadão, pelo efeito maior no dia a dia, "
    "não pela lei que o texto altera. Seja neutro. Temas possíveis (id e nome): "
    + LISTA_TEMAS
    + "."
)
ESQUEMA_TEMA = {
    "type": "object",
    "properties": {"tema_principal": {"type": "string", "enum": list(TEMAS)}},
    "required": ["tema_principal"],
    "additionalProperties": False,
}


def sem_tema(resumos: dict) -> list[str]:
    return [chave for chave, r in sorted(resumos.items()) if r.get("tema_principal") not in TEMAS]


def pedido_tema(chave: str, r: dict, oficiais: list[str]) -> str:
    partes = [
        f"Proposição: {chave}",
        f"Ementa oficial: {r.get('ementa', '')}",
        f"Resumo: {r.get('em_uma_frase', '')}",
        "O que muda: " + " ".join(r.get("o_que_muda", [])),
    ]
    if oficiais:
        partes.append("Classificação oficial: " + "; ".join(oficiais))
    partes.append("Qual é o tema principal?")
    return "\n\n".join(partes)


def _tema_valido(dados: dict) -> str:
    tema = dados.get("tema_principal")
    if tema not in TEMAS:
        raise ValueError(f"tema inválido: {tema!r}")
    return tema


def classificar(cliente_ia, chave: str, r: dict, oficiais: list[str]) -> str:
    resposta = cliente_ia.messages.create(
        model=MODELO,
        max_tokens=2000,
        system=SISTEMA_TEMA,
        messages=[{"role": "user", "content": pedido_tema(chave, r, oficiais)}],
        output_config={"effort": "low", "format": {"type": "json_schema", "schema": ESQUEMA_TEMA}},
    )
    texto_json = next(b.text for b in resposta.content if b.type == "text")
    return _tema_valido(json.loads(texto_json))


def classificar_com_claude_code(
    chave: str, r: dict, oficiais: list[str], executar=subprocess.run
) -> str:
    with tempfile.TemporaryDirectory() as pasta:
        dados = _claude_code(
            pedido_tema(chave, r, oficiais), SISTEMA_TEMA, ESQUEMA_TEMA, pasta, executar
        )
    return _tema_valido(dados)
