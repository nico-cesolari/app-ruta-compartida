# Archivo: backend/test_pool_budget.py
"""Pruebas para la distribución de presupuestos de conexiones."""

import pytest

from compartido.pools import maximo_pool_por_proceso


def test_distribuye_el_maximo_entre_workers():
    assert maximo_pool_por_proceso(10, 30, 4, "TEST") == 7
    assert maximo_pool_por_proceso(3, 9, 4, "TEST") == 2


def test_no_reduce_el_limite_configurado_con_un_solo_worker():
    assert maximo_pool_por_proceso(10, 30, 1, "TEST") == 10


@pytest.mark.parametrize(
    "configurado,total,workers",
    [(0, 30, 1), (10, 0, 1), (10, 30, 0), (10, 3, 4)],
)
def test_rechaza_presupuestos_invalidos(configurado, total, workers):
    with pytest.raises(RuntimeError):
        maximo_pool_por_proceso(configurado, total, workers, "TEST")


def test_rechaza_valores_no_enteros():
    with pytest.raises(RuntimeError):
        maximo_pool_por_proceso("grande", 30, 2, "TEST")
