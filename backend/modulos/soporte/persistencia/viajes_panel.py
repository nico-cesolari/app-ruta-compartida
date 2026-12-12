# Archivo: backend/modulos/soporte/persistencia/viajes_panel.py
"""Consultas administrativas de viajes y reservas agregadas por viaje."""
from __future__ import annotations

import sqlite3
from typing import Any

from modulos.soporte.utilidades import buscar_patron

SQL_VIAJES = """SELECT v.id, v.conductor_id, u.nombre AS conductor,
    u.email AS conductor_email, v.origen, v.destino, v.fecha_salida,
    v.fecha_salida_local, v.estado, v.asientos_totales, v.asientos_disponibles,
    v.precio_por_asiento, v.tipo_vehiculo, v.acepta_paquetes, v.creado,
    (SELECT COUNT(*) FROM solicitudes_reserva r WHERE r.viaje_id = v.id) AS cantidad_reservas
    FROM viajes v JOIN usuarios u ON u.google_id = v.conductor_id"""


def listar_viajes(
    con: sqlite3.Connection, consulta: str, limite: int, offset: int
) -> tuple[list[Any], int]:
    where, parametros = _filtro_viajes(consulta)
    total = con.execute(
        "SELECT COUNT(*) AS total FROM viajes v JOIN usuarios u "
        "ON u.google_id = v.conductor_id" + where,
        parametros,
    ).fetchone()["total"]
    filas = con.execute(
        SQL_VIAJES + where + " ORDER BY v.fecha_salida DESC LIMIT ? OFFSET ?",
        [*parametros, limite, offset],
    ).fetchall()
    return filas, int(total or 0)


def _filtro_viajes(consulta: str) -> tuple[str, list[str]]:
    if not consulta.strip():
        return "", []
    where = (
        " WHERE LOWER(v.origen) LIKE ? ESCAPE '\\' "
        "OR LOWER(v.destino) LIKE ? ESCAPE '\\' "
        "OR LOWER(COALESCE(u.nombre,'')) LIKE ? ESCAPE '\\' "
        "OR LOWER(v.estado) LIKE ? ESCAPE '\\' "
        "OR LOWER(COALESCE(v.id,'')) LIKE ? ESCAPE '\\'"
    )
    return where, [buscar_patron(consulta)] * 5
