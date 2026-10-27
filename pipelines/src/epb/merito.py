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
    r"requerimento|destaque|emenda de plenário|emendas? n[ºo°]|redação final|preliminar"
    r"|admissibilidade|pressupostos constitucionais|adiamento|urgência|retirada de pauta",
    re.IGNORECASE,
)


def e_merito(descricao: str) -> bool:
    return bool(_TEXTO.search(descricao)) and not _PROCEDIMENTO.search(descricao)
