# Archivo: backend/modulos/viajes/persistencia/asientos.py
"""Consultas SQL del agregado de disponibilidad de asientos."""
from __future__ import annotations

import json
import sqlite3

SQL_METADATOS_VIAJE = """
SELECT v.asientos_totales, v.asientos_no_disponibles,
       v.asientos_ocupados_conductor, v.tipo_vehiculo,
       v.vehiculo_marca_modelo_snapshot
FROM viajes v
WHERE v.id = ?
"""
SQL_RESERVAS_ACTIVAS = """
SELECT id, cantidad_asientos, estado, asientos_ids, creado
FROM solicitudes_reserva
WHERE viaje_id = ? AND estado IN ('pendiente', 'aceptada')
ORDER BY CASE WHEN estado = 'aceptada' THEN 0 ELSE 1 END, creado, id
"""


def obtener_metadatos(con: sqlite3.Connection, viaje_id: str):
    """Obtiene capacidad y preferencias del vehículo usadas por el reconciliador."""
    return con.execute(SQL_METADATOS_VIAJE, (viaje_id,)).fetchone()


def obtener_reservas_activas(con: sqlite3.Connection, viaje_id: str):
    """Obtiene solicitudes activas en orden determinista de prioridad."""
    return con.execute(SQL_RESERVAS_ACTIVAS, (viaje_id,)).fetchall()


def guardar_layout(con: sqlite3.Connection, viaje_id: str, layout_json: str) -> None:
    """Persiste el plano normalizado de asientos del viaje."""
    con.execute("UPDATE viajes SET layout_asientos = ? WHERE id = ?", (layout_json, viaje_id))


def guardar_asientos_reserva(
    con: sqlite3.Connection, reserva_id: str, asientos_json: str,
) -> None:
    """Guarda la selección y sincroniza sus plazas únicas dentro de la transacción.

    El reconciliador puede reemplazar identificadores históricos o duplicados.
    La tabla de plazas debe reflejar siempre el mismo conjunto que el JSON.
    """
    reserva = con.execute(
        "SELECT viaje_id, estado FROM solicitudes_reserva WHERE id = ?",
        (reserva_id,),
    ).fetchone()
    con.execute(
        "UPDATE solicitudes_reserva SET asientos_ids = ? WHERE id = ?",
        (asientos_json, reserva_id),
    )
    if reserva is None:
        return

    con.execute(
        "DELETE FROM solicitudes_asientos_activos WHERE solicitud_id = ?",
        (reserva_id,),
    )
    if reserva["estado"] not in ("pendiente", "aceptada"):
        return

    try:
        asientos = json.loads(asientos_json or "[]")
    except (TypeError, ValueError):
        asientos = []
    if not isinstance(asientos, list):
        return

    asientos_validos = list(dict.fromkeys(
        valor.strip() for valor in asientos
        if isinstance(valor, str) and valor.strip()
    ))
    if asientos_validos:
        con.executemany(
            """INSERT INTO solicitudes_asientos_activos
               (viaje_id, solicitud_id, asiento_id) VALUES (?, ?, ?)""",
            [
                (reserva["viaje_id"], reserva_id, asiento_id)
                for asiento_id in asientos_validos
            ],
        )
