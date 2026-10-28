"""Candidaturas e bens declarados, dos arquivos de dados abertos do TSE.

Cada eleição tem um zip de candidaturas (consulta_cand_AAAA.zip) e, desde 2006, um
de bens (bem_candidato_AAAA.zip), com um CSV por UF e, nos anos recentes, um CSV
"_BRASIL" com tudo. Os CSVs são em latin-1, separados por ";", e marcam a falta de
informação com "#NULO#", "#NE#", "-1", "-3" ou "-4". Os arquivos são grandes (centenas
de MB nas eleições municipais) e quase nunca mudam depois da eleição, por isso ficam
numa pasta de cache e são lidos linha a linha. O CPF não é publicado em 1994 nem desde
2024 ("-4", não divulgável); nesses anos a pessoa é achada pelo título de eleitor ou pelo
nome com a data de nascimento (ver epb.tse).

Portal: https://dadosabertos.tse.jus.br/dataset/?groups=candidatos
"""

from __future__ import annotations

import csv
import hashlib
import io
import zipfile
from collections.abc import Callable, Iterator
from dataclasses import asdict, dataclass
from pathlib import Path

from epb.http import Cliente

BASE = "https://cdn.tse.jus.br/estatistica/sead/odsele"
URL_CANDIDATOS = BASE + "/consulta_cand/consulta_cand_{ano}.zip"
URL_BENS = BASE + "/bem_candidato/bem_candidato_{ano}.zip"
# Eleições gerais (federal e estadual) nos anos pares não múltiplos de 4; municipais nos
# múltiplos de 4. Os arquivos começam em 1994 no formato atual.
PRIMEIRO_ANO = 1994
PRIMEIRO_ANO_BENS = 2006
NULOS = {"", "#NULO#", "#NULO", "#NE#", "#NE", "-1", "-3", "-4", "NÃO DIVULGÁVEL"}


@dataclass(frozen=True)
class Arquivo:
    url: str
    caminho: Path
    sha256: str


@dataclass(frozen=True)
class Candidatura:
    ano: int
    turno: int
    sq_candidato: str
    cpf: str | None
    titulo: str | None
    nome: str
    nome_urna: str
    cargo: str
    uf: str
    municipio: str | None
    partido: str | None
    numero: str | None
    situacao_candidatura: str | None
    resultado: str | None
    ocupacao: str | None
    nascimento: str | None
    instrucao: str | None

    @property
    def eleito(self) -> bool:
        # Em 1998 o TSE escreve só "MÉDIA" para quem entrou pelas sobras.
        resultado = (self.resultado or "").upper()
        return resultado.startswith("ELEITO") or resultado == "MÉDIA"

    def como_dict(self) -> dict:
        return asdict(self)


@dataclass(frozen=True)
class Bem:
    ano: int
    sq_candidato: str
    tipo: str
    descricao: str
    valor: float


def anos_de_eleicao(ate: int, desde: int = PRIMEIRO_ANO) -> list[int]:
    return [a for a in range(desde, ate + 1) if a % 2 == 0]


def baixar(cliente: Cliente, url: str, pasta: Path) -> Arquivo | None:
    """Baixa para o cache, se ainda não estiver lá. None quando o arquivo não existe."""
    pasta.mkdir(parents=True, exist_ok=True)
    caminho = pasta / url.rsplit("/", 1)[-1]
    if not caminho.exists():
        temporario = caminho.with_suffix(".parcial")
        with cliente._http.stream("GET", url, timeout=900, headers={"Accept": "*/*"}) as r:
            # O CDN e o servidor da CGU respondem 403 (não 404) para arquivo inexistente.
            if r.status_code in (403, 404):
                return None
            r.raise_for_status()
            with temporario.open("wb") as f:
                for pedaco in r.iter_bytes(1 << 20):
                    f.write(pedaco)
        temporario.rename(caminho)
    sha = hashlib.sha256()
    with caminho.open("rb") as f:
        for pedaco in iter(lambda: f.read(1 << 20), b""):
            sha.update(pedaco)
    return Arquivo(url=url, caminho=caminho, sha256=sha.hexdigest())


def _csvs(z: zipfile.ZipFile) -> list[str]:
    """O CSV nacional quando existe; senão, os de cada UF (nunca os dois, para não repetir)."""
    nomes = [n for n in z.namelist() if n.lower().endswith((".csv", ".txt"))]
    nacional = [n for n in nomes if "BRASIL" in n.upper()]
    return nacional or nomes


Coluna = Callable[[str], str]


def linhas(caminho: Path, filtro: Callable[[Coluna], bool] | None = None) -> Iterator[dict]:
    """Linhas dos CSVs do zip. O filtro recebe uma função coluna -> valor e roda antes de
    montar o dicionário: nas eleições municipais são meio milhão de linhas por ano, e só
    algumas centenas interessam."""
    with zipfile.ZipFile(caminho) as z:
        for nome in _csvs(z):
            with z.open(nome) as f:
                leitor = csv.reader(
                    io.TextIOWrapper(f, encoding="latin-1", newline=""), delimiter=";"
                )
                cabecalho = next(leitor, None)
                if not cabecalho:
                    continue
                indice = {c: i for i, c in enumerate(cabecalho)}
                atual: list[str] = []

                def coluna(c: str, indice=indice, atual=atual) -> str:
                    i = indice.get(c)
                    return atual[i] if i is not None and i < len(atual) else ""

                for linha in leitor:
                    if filtro:
                        atual[:] = linha
                        if not filtro(coluna):
                            continue
                    yield dict(zip(cabecalho, linha, strict=False))


def limpo(texto: str | None) -> str | None:
    texto = (texto or "").strip()
    return None if texto.upper() in NULOS else texto


def chaves_secundarias(titulo: str | None, nome: str | None, nascimento: str | None) -> list[str]:
    """Como achar a pessoa num ano sem CPF: título de eleitor e nome com nascimento."""
    from epb.emendas import normalizar

    chaves = [f"t:{titulo}"] if titulo else []
    if nome and nascimento:
        chaves.append(f"n:{normalizar(nome)}|{nascimento}")
    return chaves


def chaves_da_linha(coluna: Coluna) -> list[str]:
    return chaves_secundarias(
        _so_digitos(limpo(coluna("NR_TITULO_ELEITORAL_CANDIDATO")), 12),
        limpo(coluna("NM_CANDIDATO")),
        limpo(coluna("DT_NASCIMENTO")),
    )


def _v(linha: dict, *colunas: str) -> str | None:
    for coluna in colunas:
        valor = (linha.get(coluna) or "").strip()
        if valor.upper() not in NULOS:
            return valor
    return None


def _so_digitos(texto: str | None, tamanho: int) -> str | None:
    if not texto:
        return None
    digitos = "".join(c for c in texto if c.isdigit())
    if not digitos or set(digitos) == {"0"}:
        return None
    return digitos.zfill(tamanho) if len(digitos) <= tamanho else None


def cpf_valido(texto: str | None) -> str | None:
    # Alguns registros antigos trazem o CPF truncado; só o completo serve para cruzar.
    return texto if texto and len(texto) == 11 and texto.isdigit() and texto != "0" * 11 else None


def _int(texto: str | None, padrao: int = 0) -> int:
    try:
        return int(texto) if texto else padrao
    except ValueError:
        return padrao


def candidatura(linha: dict) -> Candidatura:
    return Candidatura(
        ano=_int(_v(linha, "ANO_ELEICAO")),
        turno=_int(_v(linha, "NR_TURNO"), 1),
        sq_candidato=_v(linha, "SQ_CANDIDATO") or "",
        cpf=cpf_valido(_v(linha, "NR_CPF_CANDIDATO")),
        titulo=_so_digitos(_v(linha, "NR_TITULO_ELEITORAL_CANDIDATO"), 12),
        nome=_v(linha, "NM_CANDIDATO") or "",
        nome_urna=_v(linha, "NM_URNA_CANDIDATO") or "",
        cargo=_v(linha, "DS_CARGO") or "",
        uf=_v(linha, "SG_UF") or "",
        # Nas eleições gerais, a "unidade eleitoral" é o estado; nas municipais, a cidade.
        municipio=_v(linha, "NM_UE") if _v(linha, "SG_UE") != _v(linha, "SG_UF") else None,
        partido=_v(linha, "SG_PARTIDO"),
        numero=_v(linha, "NR_CANDIDATO"),
        situacao_candidatura=_v(linha, "DS_SITUACAO_CANDIDATURA", "DS_DETALHE_SITUACAO_CAND"),
        resultado=_v(linha, "DS_SIT_TOT_TURNO"),
        ocupacao=_v(linha, "DS_OCUPACAO"),
        nascimento=_v(linha, "DT_NASCIMENTO"),
        instrucao=_v(linha, "DS_GRAU_INSTRUCAO"),
    )


def valor(texto: str | None) -> float:
    texto = (texto or "").strip()
    if not texto:
        return 0.0
    if "," in texto:
        texto = texto.replace(".", "").replace(",", ".")
    try:
        return float(texto)
    except ValueError:
        return 0.0


def bem(linha: dict) -> Bem:
    return Bem(
        ano=_int(_v(linha, "ANO_ELEICAO")),
        sq_candidato=_v(linha, "SQ_CANDIDATO") or "",
        tipo=_v(linha, "DS_TIPO_BEM_CANDIDATO") or "",
        descricao=_v(linha, "DS_BEM_CANDIDATO") or "",
        valor=valor(linha.get("VR_BEM_CANDIDATO")),
    )
