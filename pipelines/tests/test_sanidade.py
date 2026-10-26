from datetime import date

from epb.modelo import Parlamentar
from epb.sanidade import UFS, verificar


def parlamentar(i: int, uf: str) -> Parlamentar:
    return Parlamentar(
        fonte="senado",
        id_externo=str(i),
        nome_publico=f"P{i}",
        nome_civil=None,
        partido="X",
        uf=uf,
        cargo="Senador",
        inicio_mandato=date(2023, 2, 1),
        fim_mandato=None,
    )


def senado_completo() -> list[Parlamentar]:
    return [parlamentar(n * 3 + k, uf) for n, uf in enumerate(sorted(UFS)) for k in range(3)]


def test_senado_completo_passa():
    assert verificar(senado_completo(), (78, 84)) == []


def test_detecta_coleta_incompleta():
    problemas = verificar(senado_completo()[:40], (78, 84))
    assert any("fora da faixa" in p for p in problemas)


def test_detecta_ids_repetidos_e_uf_invalida():
    lista = senado_completo()
    lista[1].id_externo = lista[0].id_externo
    lista[2].uf = "XX"
    problemas = verificar(lista, (78, 84))
    assert any("repetidos" in p for p in problemas)
    assert any("inválidas" in p for p in problemas)
