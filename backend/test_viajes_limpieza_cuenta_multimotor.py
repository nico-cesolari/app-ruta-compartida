# Archivo: backend/test_viajes_limpieza_cuenta_multimotor.py
"""Regresiones multimotor para la limpieza de viajes al dar de baja una cuenta."""
from __future__ import annotations

import pytest

from modulos.viajes import limpieza_cuenta


def _crear_tablas_temporales(con) -> None:
    """Aísla el caso de uso con las mismas tablas en SQLite y PostgreSQL."""
    con.execute(
        """CREATE TEMP TABLE viajes (
            id TEXT PRIMARY KEY, conductor_id TEXT NOT NULL,
            origen TEXT, destino TEXT, origen_tipo TEXT, destino_tipo TEXT,
            origen_evento_id TEXT, destino_evento_id TEXT, descripcion TEXT,
            origen_latitud REAL, origen_longitud REAL,
            destino_latitud REAL, destino_longitud REAL
        )"""
    )
    con.execute(
        """CREATE TEMP TABLE confirmaciones_cobro (
            id TEXT PRIMARY KEY, solicitud_id TEXT, viaje_id TEXT NOT NULL
        )"""
    )
    con.execute(
        """CREATE TEMP TABLE solicitudes_reserva (
            id TEXT PRIMARY KEY, pasajero_id TEXT, viaje_id TEXT,
            estado TEXT, punto_encuentro TEXT, punto_encuentro_actualizado TEXT,
            pasajeros_json TEXT, asientos_ids TEXT, actualizado TEXT
        )"""
    )
    con.execute(
        """CREATE TEMP TABLE seguimiento_viajes (
            viaje_id TEXT PRIMARY KEY, latitud REAL, longitud REAL, rumbo REAL,
            velocidad REAL, precision_m REAL, eta_segundos INTEGER,
            distancia_restante_m REAL, polyline TEXT, ruta_actualizada TEXT,
            finalizado TEXT
        )"""
    )
    con.execute(
        "CREATE TEMP TABLE paradas_viaje (id TEXT PRIMARY KEY, viaje_id TEXT)"
    )
    con.execute(
        "CREATE TEMP TABLE paquetes (id TEXT PRIMARY KEY, viaje_id TEXT, estado_pago_sena TEXT)"
    )


@pytest.mark.parametrize("tiene_pago_confirmado", [False, True])
def test_baja_de_conductor_conserva_solo_evidencia_financiera(
    conexion_integracion, tiene_pago_confirmado: bool,
) -> None:
    """Un viaje sin cobros se borra; uno con cobro se conserva anonimizado."""
    con = conexion_integracion
    _crear_tablas_temporales(con)
    con.execute(
        """INSERT INTO viajes (
            id, conductor_id, origen, destino, origen_tipo, destino_tipo,
            descripcion, origen_latitud, origen_longitud,
            destino_latitud, destino_longitud
        ) VALUES (
            'viaje-baja-regresion', 'conductor-baja-regresion',
            'Leones', 'Villa María', 'lugar', 'lugar',
            'detalle privado', -32.66, -62.30, -32.40, -63.24
        )"""
    )
    con.execute(
        """INSERT INTO seguimiento_viajes (
            viaje_id, latitud, longitud, rumbo, velocidad, precision_m,
            eta_segundos, distancia_restante_m, polyline, ruta_actualizada
        ) VALUES (
            'viaje-baja-regresion', -32.5, -63.0, 90, 50, 5,
            300, 10000, 'polyline-privada', '2026-11-27T10:00:00Z'
        )"""
    )
    if tiene_pago_confirmado:
        con.execute(
            """INSERT INTO confirmaciones_cobro (id, solicitud_id, viaje_id)
               VALUES ('cobro-baja-regresion', 'reserva-baja-regresion',
                       'viaje-baja-regresion')"""
        )

    limpieza_cuenta._eliminar_reservas_y_viajes(
        con, "conductor-baja-regresion",
    )

    viaje = con.execute(
        "SELECT * FROM viajes WHERE id = 'viaje-baja-regresion'"
    ).fetchone()
    if not tiene_pago_confirmado:
        assert viaje is None
        return

    assert viaje is not None
    assert viaje["origen"] == "Viaje anonimizado"
    assert viaje["destino"] == "Viaje anonimizado"
    assert viaje["descripcion"] == ""
    assert viaje["origen_latitud"] is None
    seguimiento = con.execute(
        "SELECT * FROM seguimiento_viajes WHERE viaje_id = 'viaje-baja-regresion'"
    ).fetchone()
    assert seguimiento["latitud"] is None
    assert seguimiento["longitud"] is None
    assert seguimiento["polyline"] is None
