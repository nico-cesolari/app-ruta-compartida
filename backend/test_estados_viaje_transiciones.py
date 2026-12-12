# Archivo: backend/test_estados_viaje_transiciones.py
"""Pruebas de la máquina de estados del ciclo de vida de los viajes."""

import pytest
from fastapi import HTTPException

from modulos.viajes.estados_viaje import EstadoViaje


@pytest.mark.parametrize(
    ("estado_inicial", "transicion", "estado_esperado"),
    [
        ("publicado", "al_finalizar", "finalizado"),
        ("publicado", "al_cancelar", "cancelado"),
        ("completo", "al_finalizar", "finalizado"),
        ("completo", "al_cancelar", "cancelado"),
        ("finalizado", "al_finalizar", "finalizado"),
        ("cancelado", "al_cancelar", "cancelado"),
    ],
)
def test_transiciones_permitidas_del_ciclo_de_vida(
    estado_inicial: str,
    transicion: str,
    estado_esperado: str,
) -> None:
    estado = EstadoViaje.desde(estado_inicial)

    resultado = getattr(estado, transicion)()

    assert resultado.valor == estado_esperado


@pytest.mark.parametrize(
    ("estado_inicial", "transicion"),
    [
        ("finalizado", "al_cancelar"),
        ("cancelado", "al_finalizar"),
    ],
)
def test_un_estado_terminal_no_admite_la_transicion_opuesta(
    estado_inicial: str,
    transicion: str,
) -> None:
    estado = EstadoViaje.desde(estado_inicial)

    with pytest.raises(HTTPException) as error:
        getattr(estado, transicion)()

    assert error.value.status_code == 409


@pytest.mark.parametrize(
    ("estado_inicial", "disponibles", "estado_esperado"),
    [
        ("publicado", 0, "completo"),
        ("publicado", 1, "publicado"),
        ("publicado", 5, "publicado"),
        ("completo", 0, "completo"),
        ("completo", 1, "publicado"),
        ("completo", 5, "publicado"),
    ],
)
def test_disponibilidad_actualiza_publicado_y_completo(
    estado_inicial: str,
    disponibles: int,
    estado_esperado: str,
) -> None:
    estado = EstadoViaje.desde(estado_inicial)

    resultado = estado.ajustar_disponibilidad(disponibles)

    assert resultado.valor == estado_esperado


def test_estados_terminales_no_se_reabren_por_cambio_de_disponibilidad() -> None:
    for nombre in ("finalizado", "cancelado"):
        estado = EstadoViaje.desde(nombre)

        assert estado.ajustar_disponibilidad(10).valor == nombre
        assert estado.ajustar_disponibilidad(0).valor == nombre


@pytest.mark.parametrize(
    ("transicion", "estado_esperado"),
    [
        ("al_finalizar", "finalizado"),
        ("al_cancelar", "cancelado"),
    ],
)
def test_estado_heredado_conserva_compatibilidad_de_cierre(
    transicion: str,
    estado_esperado: str,
) -> None:
    estado = EstadoViaje.desde("estado_legacy")

    resultado = getattr(estado, transicion)()

    assert estado.valor == "estado_legacy"
    assert resultado.valor == estado_esperado
