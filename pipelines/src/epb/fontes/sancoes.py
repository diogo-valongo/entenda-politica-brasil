"""Cadastros de sanções da CGU: CEIS (inidôneos e suspensos) e CNEP (Lei Anticorrupção).

O Portal da Transparência publica cada cadastro completo, todo dia, num zip com um CSV
(latin-1, ";"), em /download-de-dados/<cadastro>/AAAAMMDD. O arquivo do dia pode ainda
não existir de manhã, por isso a coleta volta alguns dias até achar um. Não precisa da
chave da API. As pessoas físicas aparecem com o CPF completo, o que permite o cruzamento.
"""

from __future__ import annotations

import csv
import io
import zipfile
from dataclasses import asdict, dataclass
from datetime import date, timedelta
from pathlib import Path

import httpx

from epb.fontes.tse import Arquivo, baixar
from epb.http import Cliente

URL = "https://portaldatransparencia.gov.br/download-de-dados/{cadastro}/{dia}"
CADASTROS = ("ceis", "cnep")
DIAS_PARA_TRAS = 7


@dataclass(frozen=True)
class Sancao:
    cadastro: str  # 'CEIS' ou 'CNEP'
    cpf: str
    tipo: str
    orgao: str
    uf_orgao: str | None
    inicio: str | None
    fim: str | None
    processo: str | None
    fundamentacao: str | None
    multa: float | None

    def para_site(self) -> dict:
        d = asdict(self)
        del d["cpf"]
        return d


def _col(linha: dict, *nomes: str) -> str | None:
    """Primeira coluna presente e preenchida entre os nomes possíveis."""
    for nome in nomes:
        valor = (linha.get(nome) or "").strip()
        if valor and valor.lower() not in ("sem informação", "sem informacao", "-"):
            return valor
    return None


def _multa(texto: str | None) -> float | None:
    if not texto:
        return None
    try:
        v = float(texto.replace(".", "").replace(",", "."))
    except ValueError:
        return None
    return v or None


def ler(conteudo_zip: bytes, cadastro: str) -> list[Sancao]:
    sancoes = []
    with zipfile.ZipFile(io.BytesIO(conteudo_zip)) as z:
        for nome in z.namelist():
            if not nome.lower().endswith(".csv"):
                continue
            texto = z.read(nome).decode("latin-1")
            for linha in csv.DictReader(io.StringIO(texto), delimiter=";"):
                tipo_pessoa = (_col(linha, "TIPO DE PESSOA") or "").upper()
                if tipo_pessoa not in ("F", "PESSOA FÍSICA", "FÍSICA"):
                    continue
                documento = _col(linha, "CPF OU CNPJ DO SANCIONADO") or ""
                cpf = "".join(c for c in documento if c.isdigit())
                if len(cpf) != 11:
                    continue
                fundamentacao = _col(linha, "FUNDAMENTAÇÃO LEGAL")
                sancoes.append(
                    Sancao(
                        cadastro=cadastro.upper(),
                        cpf=cpf,
                        tipo=_col(linha, "CATEGORIA DA SANÇÃO", "TIPO DE SANÇÃO") or "",
                        orgao=_col(linha, "ÓRGÃO SANCIONADOR") or "",
                        uf_orgao=_col(linha, "UF ÓRGÃO SANCIONADOR"),
                        inicio=_col(linha, "DATA INÍCIO SANÇÃO"),
                        fim=_col(linha, "DATA FINAL SANÇÃO"),
                        processo=_col(linha, "NÚMERO DO PROCESSO"),
                        # A fundamentação copia o artigo inteiro da lei; fica só o começo.
                        fundamentacao=fundamentacao[:160] if fundamentacao else None,
                        multa=_multa(_col(linha, "VALOR DA MULTA")),
                    )
                )
    return sancoes


def coletar(
    cliente: Cliente, pasta: Path, hoje: date | None = None
) -> tuple[list[Sancao], list[Arquivo]]:
    hoje = hoje or date.today()
    sancoes: list[Sancao] = []
    arquivos: list[Arquivo] = []
    for cadastro in CADASTROS:
        for dias in range(DIAS_PARA_TRAS):
            dia = (hoje - timedelta(days=dias)).strftime("%Y%m%d")
            try:
                a = baixar(cliente, URL.format(cadastro=cadastro, dia=dia), pasta / cadastro)
            except httpx.HTTPStatusError:
                continue
            if a and a.caminho.read_bytes()[:2] == b"PK":
                break
            if a:
                a.caminho.unlink()  # página de erro em vez do zip
        else:
            raise ValueError(f"nenhum arquivo do {cadastro.upper()} em {DIAS_PARA_TRAS} dias")
        arquivos.append(a)
        sancoes.extend(ler(a.caminho.read_bytes(), cadastro))
    return sancoes, arquivos
