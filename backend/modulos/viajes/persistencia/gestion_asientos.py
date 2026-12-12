# Archivo: backend/modulos/viajes/persistencia/gestion_asientos.py
"""Persistencia de la administración de asientos del conductor."""
from __future__ import annotations

import json
import sqlite3
from typing import Any


def obtener_viaje_para_gestion(
    con: sqlite3.Connection, viaje_id: str, conductor_id: str
) -> Any:
    return con.execute(
        """SELECT id, conductor_id, estado, layout_asientos, asientos_totales
           FROM viajes WHERE id = ? AND conductor_id = ?""",
        (viaje_id, conductor_id),
    ).fetchone()


def guardar_estado_asientos(
    con: sqlite3.Connection, viaje_id: str, conductor_id: str,
    no_disponibles: list[str], ocupados_conductor: list[str],
    disponibles: int, estado: str,
) -> None:
    con.execute(
        """UPDATE viajes
           SET asientos_no_disponibles = ?, asientos_ocupados_conductor = ?,
               asientos_disponibles = ?, estado = ?
           WHERE id = ? AND conductor_id = ?""",
        (
            json.dumps(no_disponibles, ensure_ascii=False),
            json.dumps(ocupados_conductor, ensure_ascii=False),
            disponibles, estado, viaje_id, conductor_id,
        ),
    )
