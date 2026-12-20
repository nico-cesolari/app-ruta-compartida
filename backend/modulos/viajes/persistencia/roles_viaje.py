# Archivo: backend/modulos/viajes/persistencia/roles_viaje.py
"""Consultas de Viajes que condicionan la modificación de roles."""
from __future__ import annotations

import sqlite3


def contar_viajes_registrados(
    con: sqlite3.Connection, conductor_id: str
) -> int:
    """Cuenta todos los viajes asociados al conductor, sin filtrar estados."""
    fila = con.execute(
        "SELECT COUNT(*) FROM viajes WHERE conductor_id = ?",
        (conductor_id,),
    ).fetchone()
    return int(fila[0]) if fila else 0


def tiene_viajes_registrados(
    con: sqlite3.Connection, conductor_id: str
) -> bool:
    """Mantiene la consulta booleana por compatibilidad."""
    return contar_viajes_registrados(con, conductor_id) > 0


def tiene_reservas_activas(con: sqlite3.Connection, pasajero_id: str) -> bool:
    return con.execute(
        """SELECT 1 FROM solicitudes_reserva
           WHERE pasajero_id = ? AND estado IN ('pendiente', 'aceptada') LIMIT 1""",
        (pasajero_id,),
    ).fetchone() is not None