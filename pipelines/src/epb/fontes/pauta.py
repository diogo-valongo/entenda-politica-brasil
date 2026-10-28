"""Pauta das sessões deliberativas do Plenário da Câmara e do Senado.

Câmara: /eventos do órgão 180 (Plenário) e /eventos/{id}/pauta, com cada proposição em pauta.
Senado: /plenario/agenda/mes/{AAAAMMDD}, da data informada até o fim do mês. Enquanto a pauta
não é confirmada, o Senado só publica o "Comunicado" da sessão em texto; as proposições citadas
nele são extraídas pelo número. Formatos conferidos em amostras reais de 28/10/2026.
"""

from __future__ import annotations

import re
from dataclasses import asdict, dataclass, field
from datetime import date, timedelta
from pathlib import Path

import httpx

from epb.bruto import RegistroBruto, guardar
from epb.http import Cliente

CAMARA = "https://dadosabertos.camara.leg.br/api/v2"
SENADO = "https://legis.senado.leg.br/dadosabertos"
ID_PLENARIO = 180
# Siglas que viram itens da pauta; requerimentos, ofícios e afins ficam de fora, salvo os
# pedidos de urgência, que entram com a proposição a que se referem.
SIGLAS = {"PEC", "PL", "PLP", "MPV", "PLV", "PDL", "PLN"}
SIGLA_SENADO = {"MP": "MPV"}


@dataclass
class ItemPauta:
    titulo: str  # "PL 5902/2023"
    sigla: str
    numero: int
    ano: int
    ementa: str | None = None
    regime: str | None = None
    urgencia: bool = False
    pedido_urgencia: bool = False  # o item é o requerimento de urgência, não o mérito
    relator: str | None = None
    url: str | None = None


@dataclass
class Sessao:
    casa: str  # 'camara' ou 'senado'
    id_externo: str
    data: str  # AAAA-MM-DD
    hora: str | None
    tipo: str
    situacao: str
    url: str | None
    itens: list[ItemPauta] = field(default_factory=list)
    comunicado: str | None = None

    def como_dict(self) -> dict:
        return asdict(self)


def _titulo(sigla: str, numero: int, ano: int) -> str:
    return f"{sigla} {numero}/{ano}"


def deliberativa(tipo: str) -> bool:
    t = tipo.lower()
    return "deliberativa" in t and "não deliberativa" not in t and "nao deliberativa" not in t


# ---------------------------------------------------------------- Câmara


def sessoes_camara(eventos: list[dict]) -> list[Sessao]:
    """Sessões deliberativas do Plenário, sem a pauta, em ordem de data."""
    saida = []
    for e in eventos:
        if not deliberativa(e.get("descricaoTipo") or ""):
            continue
        if not any(o.get("id") == ID_PLENARIO for o in e.get("orgaos") or []):
            continue
        if (e.get("situacao") or "").lower() == "cancelada":
            continue
        inicio = e.get("dataHoraInicio") or ""
        saida.append(
            Sessao(
                casa="camara",
                id_externo=str(e["id"]),
                data=inicio[:10],
                hora=inicio[11:16] or None,
                # "Sessão Deliberativa Extraordinária Semipresencial (AM nº 123/2020)"
                tipo=re.sub(
                    r"\s*\(AM [^)]*\)", "", e.get("descricao") or e.get("descricaoTipo") or ""
                ).strip(),
                situacao=e.get("situacao") or "",
                url=f"https://www.camara.leg.br/evento-legislativo/{e['id']}",
            )
        )
    return sorted(saida, key=lambda s: (s.data, s.hora or ""))


def _item_camara(p: dict, item: dict, pedido_urgencia: bool) -> ItemPauta | None:
    sigla = p.get("siglaTipo")
    if sigla not in SIGLAS:
        return None
    numero, ano = int(p["numero"]), int(p["ano"])
    rel = item.get("relator") or None
    regime = None if pedido_urgencia else item.get("regime")
    return ItemPauta(
        titulo=_titulo(sigla, numero, ano),
        sigla=sigla,
        numero=numero,
        ano=ano,
        ementa=(p.get("ementa") or "").strip() or None,
        regime=regime,
        urgencia=bool(regime and "urgência" in regime.lower()),
        pedido_urgencia=pedido_urgencia,
        relator=f"{rel['nome']} ({rel.get('siglaPartido')}-{rel.get('siglaUf')})" if rel else None,
        url=f"https://www.camara.leg.br/propostas-legislativas/{p['id']}" if p.get("id") else None,
    )


def itens_camara(pauta: list[dict]) -> list[ItemPauta]:
    """Itens da pauta de uma sessão. A API repete um item por votação; fica um por título."""
    saida: dict[str, ItemPauta] = {}
    for item in sorted(pauta, key=lambda i: i.get("ordem") or 0):
        prop = item.get("proposicao_") or {}
        relacionada = item.get("proposicaoRelacionada_")
        if prop.get("siglaTipo") == "REQ" and relacionada:
            novo = _item_camara(relacionada, item, pedido_urgencia=True)
        else:
            novo = _item_camara(prop, item, pedido_urgencia=False)
        if novo and novo.titulo not in saida:
            saida[novo.titulo] = novo
    return list(saida.values())


# ---------------------------------------------------------------- Senado

# "PL nº 5.649/2026", "MP nº 1.375/2026", "PEC 8/2025"
CITACAO = re.compile(r"\b(PEC|PLP|PLN|PDL|PLV|PL|MPV|MP)\s*(?:n[º°o.]\s*)?([\d.]+)\s*/\s*(\d{4})")


def citadas(texto: str) -> list[tuple[str, int, int]]:
    """Proposições citadas no comunicado. Quando ele lista as matérias em tópicos ("- PL nº..."),
    vale só a primeira citação de cada tópico; as outras explicam a origem ("oriunda da MP...")."""
    topicos = [
        m[0]
        for linha in (texto or "").splitlines()
        if linha.strip().startswith("-") and (m := CITACAO.findall(linha))
    ]
    vistas: list[tuple[str, int, int]] = []
    for sigla, numero, ano in topicos or CITACAO.findall(texto or ""):
        chave = (SIGLA_SENADO.get(sigla, sigla), int(numero.replace(".", "")), int(ano))
        if chave not in vistas:
            vistas.append(chave)
    return vistas


def _lista(x) -> list:
    if x is None:
        return []
    return x if isinstance(x, list) else [x]


def _materias(no) -> list[dict]:
    """Procura matérias na sessão, qualquer que seja o aninhamento (o formato com pauta
    confirmada ainda não apareceu nas amostras)."""
    achadas: list[dict] = []
    if isinstance(no, dict):
        sigla = no.get("SiglaMateria") or no.get("Sigla")
        numero = no.get("NumeroMateria") or no.get("Numero")
        ano = no.get("AnoMateria") or no.get("Ano")
        if sigla and numero and ano and str(numero).replace(".", "").isdigit():
            achadas.append(no)
        else:
            for v in no.values():
                achadas.extend(_materias(v))
    elif isinstance(no, list):
        for v in no:
            achadas.extend(_materias(v))
    return achadas


def _item_senado(sigla: str, numero: int, ano: int, ementa: str | None = None) -> ItemPauta | None:
    sigla = SIGLA_SENADO.get(sigla, sigla)
    if sigla not in SIGLAS:
        return None
    return ItemPauta(
        titulo=_titulo(sigla, numero, ano),
        sigla=sigla,
        numero=numero,
        ano=ano,
        ementa=ementa,
        url=(
            "https://www25.senado.leg.br/web/atividade/materias/-/materia/pesquisa?"
            f"sigla={sigla}&numero={numero}&ano={ano}"
        ),
    )


def sessoes_senado(agenda: dict) -> list[Sessao]:
    sessoes = ((agenda.get("AgendaPlenario") or {}).get("Sessoes") or {}).get("Sessao")
    saida = []
    for s in _lista(sessoes):
        tipo = (s.get("TipoSessao") or "").strip()
        if not deliberativa(tipo) or (s.get("SituacaoSessao") or "").lower() == "cancelada":
            continue
        itens: dict[str, ItemPauta] = {}
        for m in _materias(s.get("Materias") or s.get("Pauta") or {}):
            sigla = m.get("SiglaMateria") or m.get("Sigla")
            numero = int(str(m.get("NumeroMateria") or m.get("Numero")).replace(".", ""))
            item = _item_senado(
                sigla,
                numero,
                int(m.get("AnoMateria") or m.get("Ano")),
                m.get("Ementa") or m.get("EmentaMateria"),
            )
            if item:
                itens.setdefault(item.titulo, item)
        comunicado = (s.get("Comunicado") or "").strip() or None
        if not itens and comunicado:
            for sigla, numero, ano in citadas(comunicado):
                item = _item_senado(sigla, numero, ano)
                if item:
                    itens.setdefault(item.titulo, item)
        saida.append(
            Sessao(
                casa="senado",
                id_externo=str(s.get("CodigoSessao") or ""),
                data=s.get("Data") or "",
                hora=s.get("Hora") or None,
                tipo=tipo.capitalize(),
                situacao=s.get("SituacaoSessao") or "",
                url="https://www25.senado.leg.br/web/atividade/sessao-plenaria",
                itens=list(itens.values()),
                comunicado=comunicado,
            )
        )
    return sorted(saida, key=lambda s: (s.data, s.hora or ""))


# ---------------------------------------------------------------- Coleta


def _baixar(cliente: Cliente, url: str, params: dict | None, bruto: Path | None, orgao: str):
    resposta = cliente.get(url, params=params)
    registro = guardar(bruto, orgao, str(resposta.url), resposta.content) if bruto else None
    return resposta.json(), registro


def coletar_camara(
    cliente: Cliente, inicio: date, fim: date, bruto: Path | None
) -> tuple[list[Sessao], list[RegistroBruto]]:
    params = {
        "idOrgao": ID_PLENARIO,
        "dataInicio": inicio.isoformat(),
        "dataFim": fim.isoformat(),
        "itens": 100,
    }
    corpo, reg = _baixar(cliente, f"{CAMARA}/eventos", params, bruto, "camara")
    registros = [reg] if reg else []
    sessoes = sessoes_camara(corpo.get("dados", []))
    for s in sessoes:
        pauta, reg = _baixar(
            cliente, f"{CAMARA}/eventos/{s.id_externo}/pauta", None, bruto, "camara"
        )
        if reg:
            registros.append(reg)
        s.itens = itens_camara(pauta.get("dados", []))
    return sessoes, registros


def coletar_senado(
    cliente: Cliente, inicio: date, fim: date, bruto: Path | None
) -> tuple[list[Sessao], list[RegistroBruto]]:
    """A agenda do mês vai da data pedida ao fim do mês: uma chamada por mês da janela."""
    sessoes: dict[str, Sessao] = {}
    registros = []
    dia = inicio
    while dia <= fim:
        url = f"{SENADO}/plenario/agenda/mes/{dia.strftime('%Y%m%d')}.json"
        corpo, reg = _baixar(cliente, url, None, bruto, "senado")
        if reg:
            registros.append(reg)
        for s in sessoes_senado(corpo):
            if inicio.isoformat() <= s.data <= fim.isoformat():
                sessoes[s.id_externo or f"{s.data}{s.hora}"] = s
        dia = (dia.replace(day=1) + timedelta(days=32)).replace(day=1)
    for sessao in sessoes.values():
        for item in sessao.itens:
            if not item.ementa:
                completar_senado(cliente, item)
    return sorted(sessoes.values(), key=lambda s: (s.data, s.hora or "")), registros


def completar_senado(cliente: Cliente, item: ItemPauta) -> None:
    """Busca a ementa e a página da matéria, que o comunicado da sessão não traz.
    Sem resposta, o item fica só com o número."""
    try:
        resposta = cliente.get(
            f"{SENADO}/processo.json",
            params={"sigla": item.sigla, "numero": item.numero, "ano": item.ano},
        )
        achados = resposta.json()
    except (httpx.HTTPError, ValueError):
        return
    for p in achados if isinstance(achados, list) else []:
        if p.get("identificacao") == item.titulo:
            item.ementa = p.get("ementa") or item.ementa
            if p.get("codigoMateria"):
                item.url = (
                    "https://www25.senado.leg.br/web/atividade/materias/-/materia/"
                    f"{p['codigoMateria']}"
                )
            return
