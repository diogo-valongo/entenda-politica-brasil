"""Decide se uma votação nominal é sobre o texto da proposição.

Uma proposição passa por várias votações: requerimentos de urgência, destaques,
emendas avulsas, redação final. Só as votações do texto principal servem para
dizer quem apoiou e quem se opôs. A regra fica num lugar só, é explicada na
metodologia do site e a descrição da votação sempre aparece junto do resultado.
"""

from __future__ import annotations

import re

_TEXTO = re.compile(
    r"projeto de lei|proposta de emenda|medida provisória|substitutivo|subemenda substitutiva"
    r"|projeto de decreto legislativo",
    re.IGNORECASE,
)
_PROCEDIMENTO = re.compile(
    r"requerimento|destaque|destacad[oa]|emenda de plenário|emendas? n[ºo°]|redação final"
    r"|preliminar|admissibilidade|pressupostos constitucionais|adiamento|urgência"
    r"|retirada de pauta",
    re.IGNORECASE,
)


# "Aprovado o projeto, ressalvados os destaques" é a votação do texto: os
# destaques vêm depois, em votações próprias.
_RESSALVA = re.compile(
    r"ressalvad[oa]s?\s+(?:os|o|as|a)?\s*(?:destaques?|emendas?)[^,.;]*", re.IGNORECASE
)


def e_merito(descricao: str) -> bool:
    texto = _RESSALVA.sub("", descricao)
    return bool(_TEXTO.search(texto)) and not _PROCEDIMENTO.search(texto)
