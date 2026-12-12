# Archivo: backend/modulos/viajes/persistencia/cobros.py
"""Consultas mínimas de Viajes expuestas a la conciliación de cobros."""
from __future__ import annotations

import sqlite3
from typing import Any


def obtener_viaje_para_cobro(
    con: sqlite3.Connection, viaje_id: str, conductor_id: str
) -> Any:
    try:
        return con.execute(
            """SELECT id, conductor_id, estado, origen, destino,
                      precio_por_asiento, precio_por_asiento_centavos,
                      moneda_precio_codigo
               FROM viajes WHERE id = ? AND conductor_id = ?""",
            (viaje_id, conductor_id),
        ).fetchone()
    except sqlite3.OperationalError:
        # Compatibilidad de lectura para esquemas SQLite anteriores al snapshot ISO.
        fila = con.execute(
            """SELECT id, conductor_id, estado, origen, destino, precio_por_asiento
               FROM viajes WHERE id = ? AND conductor_id = ?""",
            (viaje_id, conductor_id),
        ).fetchone()
        if fila is None:
            return None
        datos = dict(fila)
        datos["precio_por_asiento_centavos"] = None
        datos["moneda_precio_codigo"] = "ARS"
        return datos


def obtener_solicitud_aceptada_para_cobro(
    con: sqlite3.Connection, solicitud_id: str, viaje_id: str
) -> Any:
    return con.execute(
        """SELECT id, pasajero_id, cantidad_asientos
           FROM solicitudes_reserva
           WHERE id = ? AND viaje_id = ? AND estado = 'aceptada'""",
        (solicitud_id, viaje_id),
    ).fetchone()
