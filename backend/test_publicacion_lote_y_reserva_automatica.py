# Archivo: backend/test_publicacion_lote_y_reserva_automatica.py
"""Contratos de publicación múltiple y reserva inmediata."""
from __future__ import annotations

import pytest
from pydantic import ValidationError

from modulos.viajes.modelos import LoteViajesBody, SolicitudBody, ViajeBody
from modulos.viajes.casos_uso.solicitudes_creacion import _datos_solicitud


def test_lote_acepta_fechas_individuales_sin_exigir_rango() -> None:
    viaje = ViajeBody(
        fecha_salida="2099-11-24T18:30:00-03:00",
        asientos_totales=3,
    )
    lote = LoteViajesBody(
        viaje=viaje,
        fechas_salida=["2099-11-24", "2099-11-26", "2099-11-29"],
    )

    assert lote.fechas_salida == ["2099-11-24", "2099-11-26", "2099-11-29"]


def test_lote_rechaza_fechas_repetidas() -> None:
    viaje = ViajeBody(
        fecha_salida="2099-11-24T18:30:00-03:00",
        asientos_totales=3,
    )

    with pytest.raises(ValidationError, match="No repitas una fecha"):
        LoteViajesBody(
            viaje=viaje,
            fechas_salida=["2099-11-24", "2099-11-24"],
        )


@pytest.mark.parametrize(
    ("reserva_automatica", "estado_esperado"),
    [(True, "aceptada"), (False, "pendiente")],
)
def test_publicacion_define_estado_inicial_de_reserva(
    reserva_automatica: bool,
    estado_esperado: str,
) -> None:
    datos = _datos_solicitud(
        {"id": "viaje-1"},
        SolicitudBody(cantidad_asientos=1),
        {"google_id": "pasajero-1"},
        "solicitud-1",
        ["asiento-1"],
        [{"nombre_completo": "Pasajero"}],
        "efectivo",
        {
            "cantidad_mascotas": 0,
            "cantidad_bebes": 0,
            "detalle_mascotas": "",
            "detalle_bebes": "",
        },
        "2099-11-24T18:30:00Z",
        reserva_automatica=reserva_automatica,
    )

    assert datos["estado"] == estado_esperado
