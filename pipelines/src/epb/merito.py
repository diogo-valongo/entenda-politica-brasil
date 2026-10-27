"""Decide se uma votação nominal é sobre o texto da proposição.

Uma proposição passa por várias votações: requerimentos de urgência, destaques,
emendas avulsas, redação final. Só as votações do texto principal servem para
dizer quem apoiou e quem se opôs. A regra fica num lugar só, é explicada na
metodologia do site e a descrição da votação sempre aparece junto do resultado.
"""

from __future__ import annotations

import re

_TEXTO = re.compile(
    r"projeto de lei|proposta de emenda|medida provisória|substitutiv"
    r"|projeto de decreto legislativo|\b(?:PEC|PLP?|PLV|PDL|MPV)\b",
    re.IGNORECASE,
)
_PROCEDIMENTO = re.compile(
    r"requerimento|destaque|destacad[oa]s?|emenda de plenário|emendas? n[ºo°]|redação final"
    r"|preliminar|admissibilidade|pressupostos constitucionais|adiamento|urgência"
    r"|retirada de pauta",
    re.IGNORECASE,
)

# Trechos que parecem procedimento, mas fazem parte da votação do texto. São
# retirados da descrição antes de aplicar as regras acima.
_PARTES_DO_TEXTO = [
    # "Aprovado o projeto, ressalvados os destaques": os destaques vêm depois.
    r"ressalvad[oa]s?\s+(?:os|o|as|a)?\s*(?:destaques?|emendas?)[^,.;]*",
    # No Senado, o texto do relator é votado como "Emenda nº 8 (Substitutivo)".
    r"emenda\s+n[ºo°.]?\s*[\d.]+\s*\((?=substitutivo\))",
    # Projeto de conversão votado junto com os pressupostos da medida provisória.
    r"\s(?:e|,)\s+(?:dos\s+)?pressupostos constitucionais d[ao]s?\s+(?:MPV|medida provisória)",
    # "Projeto ... e Emenda nº 2" ou "e das Emendas nºs 23 e 26, de redação".
    r"\se\s+(?:das?\s+)?emendas?\s+n[ºo°]s?\s*[\d.,\se]+(?:,\s*de redação)?",
]
_LIMPAR = re.compile("|".join(_PARTES_DO_TEXTO), re.IGNORECASE)


def e_merito(descricao: str) -> bool:
    texto = _LIMPAR.sub(" ", descricao)
    return bool(_TEXTO.search(texto)) and not _PROCEDIMENTO.search(texto)
