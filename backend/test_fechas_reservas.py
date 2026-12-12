# Archivo: backend/test_fechas_reservas.py
"""Regresiones de fechas con offsets en la creación de reservas."""

import pytest

from modulos.viajes.casos_uso.solicitudes_creacion import (
    ErrorSolicitudCreacion,
    _fecha_salida_futura,
    _validar_viaje,
)
from modulos.viajes.modelos import SolicitudBody
from modulos.viajes.casos_uso.solicitudes import _viaje_admite_reservas


AHORA = "2026-11-24T12:00:00.000000Z"


@pytest.mark.parametrize(
    ("salida", "esperado"),
    [
        # 13:00Z: futuro, aunque el texto comienza por una hora local menor.
        ("2026-11-24T10:00:00-03:00", True),
        # 10:00Z: pasado, aunque el texto comienza por una hora mayor.
        ("2026-11-24T13:00:00+03:00", False),
        ("2026-11-24T12:00:00Z", False),
        ("2026-11-24T12:00:01Z", True),
        # Los timestamps históricos sin zona se interpretan como UTC.
        ("2026-11-24T12:00:01", True),
    ],
)
def test_fecha_salida_se_compara_por_instante_utc(salida, esperado):
    assert _fecha_salida_futura(salida, AHORA) is esperado


@pytest.mark.parametrize("salida", [None, "", "mañana", "2026-99-99T10:00:00Z"])
def test_fecha_invalida_no_admite_reservas(salida):
    assert _fecha_salida_futura(salida, AHORA) is False


def test_validar_viaje_rechaza_fecha_pasada_con_offset_que_parece_futura(monkeypatch):
    viaje = {
        "id": "viaje-offset",
        "conductor_id": "conductor",
        "estado": "publicado",
        "fecha_salida": "2026-11-24T13:00:00+03:00",
        "acepta_mascotas": 0,
        "acepta_bebes": 0,
    }
    monkeypatch.setattr(
        "modulos.viajes.casos_uso.solicitudes_creacion.repositorio.obtener_viaje",
        lambda *_: viaje,
    )
    monkeypatch.setattr(
        "modulos.viajes.casos_uso.solicitudes_creacion.ahora_iso",
        lambda: AHORA,
    )

    with pytest.raises(ErrorSolicitudCreacion) as error:
        _validar_viaje(None, "viaje-offset", "pasajero", SolicitudBody(cantidad_asientos=1))

    assert error.value.codigo == 409
    assert error.value.mensaje == "Este viaje ya no acepta reservas."


def test_validar_viaje_acepta_fecha_futura_con_offset(monkeypatch):
    viaje = {
        "id": "viaje-offset",
        "conductor_id": "conductor",
        "estado": "publicado",
        "fecha_salida": "2026-11-24T10:00:00-03:00",
        "acepta_mascotas": 0,
        "acepta_bebes": 0,
    }
    monkeypatch.setattr(
        "modulos.viajes.casos_uso.solicitudes_creacion.repositorio.obtener_viaje",
        lambda *_: viaje,
    )
    monkeypatch.setattr(
        "modulos.viajes.casos_uso.solicitudes_creacion.ahora_iso",
        lambda: AHORA,
    )

    resultado = _validar_viaje(
        None, "viaje-offset", "pasajero", SolicitudBody(cantidad_asientos=1)
    )

    assert resultado is viaje



@pytest.mark.parametrize(
    ("salida", "esperado"),
    [
        ("2026-11-24T10:00:00-03:00", True),
        ("2026-11-24T13:00:00+03:00", False),
        ("2026-11-24T12:00:00Z", False),
        ("fecha-invalida", False),
    ],
)
def test_edicion_de_reserva_usa_la_misma_regla_temporal(salida, esperado, monkeypatch):
    monkeypatch.setattr(
        "modulos.viajes.casos_uso.solicitudes.ahora_iso",
        lambda: AHORA,
    )
    assert _viaje_admite_reservas(
        {"estado_viaje": "publicado", "fecha_salida": salida}
    ) is esperado


def test_viaje_no_publicado_no_admite_edicion_aunque_su_fecha_sea_futura(monkeypatch):
    monkeypatch.setattr(
        "modulos.viajes.casos_uso.solicitudes.ahora_iso",
        lambda: AHORA,
    )
    assert _viaje_admite_reservas(
        {"estado_viaje": "finalizado", "fecha_salida": "2026-11-25T10:00:00Z"}
    ) is False
