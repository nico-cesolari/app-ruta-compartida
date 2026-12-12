# Archivo: backend/test_fecha_verificacion_viajes.py
"""Regresiones de fechas locales usadas al presentar viajes."""

from datetime import datetime, timezone

from modulos.viajes.consultas_viajes import _fecha_local_verificacion


def test_fecha_verificacion_usa_huso_de_cordoba_al_cruzar_medianoche() -> None:
    instante = datetime(2026, 11, 23, 2, 30, tzinfo=timezone.utc)

    assert _fecha_local_verificacion(instante) == "2026-11-22"


def test_fecha_verificacion_acepta_instantes_con_offset() -> None:
    instante = datetime.fromisoformat("2026-11-23T00:30:00+03:00")

    assert _fecha_local_verificacion(instante) == "2026-11-22"


def test_fecha_verificacion_no_acepta_datetime_naive() -> None:
    try:
        _fecha_local_verificacion(datetime(2026, 11, 23, 0, 30))
    except ValueError as error:
        assert "zona horaria" in str(error)
    else:
        raise AssertionError("Debe exigir una fecha con zona horaria.")
