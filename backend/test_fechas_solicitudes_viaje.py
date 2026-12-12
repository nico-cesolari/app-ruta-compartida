# Archivo: backend/test_fechas_solicitudes_viaje.py
"""Regresiones para la interpretación de fechas de pedidos de viaje."""

from datetime import datetime, timezone

import pytest

from modulos.viajes.casos_uso.solicitudes_viaje import (
    ErrorSolicitudViaje,
    _normalizar_fecha_salida,
)


def test_fecha_sin_zona_se_interpreta_en_hora_de_cordoba() -> None:
    ahora = datetime(2026, 11, 22, 12, 0, tzinfo=timezone.utc)

    fecha = _normalizar_fecha_salida("2026-11-23T10:00:00", ahora)

    assert fecha == datetime(2026, 11, 23, 13, 0, tzinfo=timezone.utc)


def test_fecha_con_zona_se_normaliza_a_utc() -> None:
    ahora = datetime(2026, 11, 22, 12, 0, tzinfo=timezone.utc)

    desde_cordoba = _normalizar_fecha_salida("2026-11-23T10:00:00-03:00", ahora)
    desde_utc = _normalizar_fecha_salida("2026-11-23T13:00:00Z", ahora)

    assert desde_cordoba == desde_utc
    assert desde_cordoba.tzinfo == timezone.utc


def test_fecha_pasada_se_rechaza_independientemente_de_la_zona_del_host() -> None:
    ahora = datetime(2026, 11, 23, 13, 0, tzinfo=timezone.utc)

    with pytest.raises(ErrorSolicitudViaje, match="deben ser futuras"):
        _normalizar_fecha_salida("2026-11-23T10:00:00", ahora)


def test_fecha_con_formato_invalido_se_rechaza() -> None:
    with pytest.raises(ErrorSolicitudViaje, match="formato válido"):
        _normalizar_fecha_salida("mañana a las diez")



def test_z_horaria_que_cruza_medianoche_usa_la_fecha_real_de_cordoba() -> None:
    ahora = datetime(2026, 11, 22, 12, 0, tzinfo=timezone.utc)
    fecha = _normalizar_fecha_salida("2026-11-23T02:30:00Z", ahora)
    assert fecha.astimezone(__import__("zoneinfo").ZoneInfo("America/Argentina/Cordoba")).date().isoformat() == "2026-11-22"
