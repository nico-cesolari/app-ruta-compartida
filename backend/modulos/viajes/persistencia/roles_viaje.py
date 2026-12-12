# Archivo: backend/modulos/viajes/persistencia/roles_viaje.py
"""Consultas de Viajes que condicionan la modificación de roles."""
from __future__ import annotations

import sqlite3


def tiene_viajes_registrados(
    con: sqlite3.Connection, conductor_id: str
) -> bool:
    return con.execute(
        "SELECT 1 FROM viajes WHERE conductor_id = ? LIMIT 1",
        (conductor_id,),
    ).fetchone() is not None


def tiene_reservas_activas(con: sqlite3.Connection, pasajero_id: str) -> bool:
    return con.execute(
        """SELECT 1 FROM solicitudes_reserva
           WHERE pasajero_id = ? AND estado IN ('pendiente', 'aceptada') LIMIT 1""",
        (pasajero_id,),
    ).fetchone() is not None
