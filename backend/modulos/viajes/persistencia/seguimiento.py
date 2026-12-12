# Archivo: backend/modulos/viajes/persistencia/seguimiento.py
"""Persistencia del seguimiento GPS de viajes."""
from __future__ import annotations

import sqlite3
from typing import Any


def obtener_viaje(con: sqlite3.Connection, viaje_id: str) -> Any:
    return con.execute("SELECT * FROM viajes WHERE id = ?", (viaje_id,)).fetchone()


def obtener_viaje_propio(
    con: sqlite3.Connection, viaje_id: str, conductor_id: str
) -> Any:
    return con.execute(
        "SELECT * FROM viajes WHERE id = ? AND conductor_id = ?",
        (viaje_id, conductor_id),
    ).fetchone()


def tiene_reserva_aceptada(
    con: sqlite3.Connection, viaje_id: str, pasajero_id: str
) -> bool:
    return con.execute(
        """SELECT 1 FROM solicitudes_reserva
           WHERE viaje_id = ? AND pasajero_id = ? AND estado = 'aceptada' LIMIT 1""",
        (viaje_id, pasajero_id),
    ).fetchone() is not None


def iniciar_seguimiento(
    con: sqlite3.Connection, viaje_id: str, iniciado: str
) -> None:
    con.execute(
        """INSERT INTO seguimiento_viajes (viaje_id, iniciado, finalizado)
           VALUES (?, ?, NULL)
           ON CONFLICT(viaje_id) DO UPDATE
           SET iniciado = excluded.iniciado, finalizado = NULL""",
        (viaje_id, iniciado),
    )


def listar_pasajeros_aceptados(con: sqlite3.Connection, viaje_id: str) -> list[Any]:
    return con.execute(
        """SELECT DISTINCT pasajero_id FROM solicitudes_reserva
           WHERE viaje_id = ? AND estado = 'aceptada'""",
        (viaje_id,),
    ).fetchall()


def obtener_estado(con: sqlite3.Connection, viaje_id: str) -> Any:
    return con.execute(
        "SELECT * FROM seguimiento_viajes WHERE viaje_id = ?", (viaje_id,)
    ).fetchone()


def guardar_posicion(
    con: sqlite3.Connection, viaje_id: str, datos: dict[str, Any]
) -> None:
    con.execute(
        """UPDATE seguimiento_viajes
           SET latitud = :latitud, longitud = :longitud, rumbo = :rumbo,
               velocidad = :velocidad, precision_m = :precision_m, actualizado = :actualizado,
               eta_segundos = :eta_segundos, distancia_restante_m = :distancia_restante_m,
               polyline = :polyline,
               ruta_actualizada = CASE WHEN :recalcular THEN :actualizado ELSE ruta_actualizada END
           WHERE viaje_id = :viaje_id""",
        {**datos, "viaje_id": viaje_id},
    )

def listar_puntos_encuentro_aceptados(con: sqlite3.Connection, viaje_id: str) -> list[Any]:
    """Lista solo reservas aceptadas con puntos de encuentro geolocalizados."""
    return con.execute(
        """SELECT id, pasajero_id, punto_encuentro,
                  punto_encuentro_latitud, punto_encuentro_longitud,
                  conductor_cerca_notificada_en, conductor_afuera_notificada_en
           FROM solicitudes_reserva
           WHERE viaje_id = ? AND estado = 'aceptada'
             AND punto_encuentro_latitud IS NOT NULL
             AND punto_encuentro_longitud IS NOT NULL
           ORDER BY id""",
        (viaje_id,),
    ).fetchall()


def marcar_conductor_cerca(
    con: sqlite3.Connection, solicitud_id: str, actualizado: str,
) -> bool:
    """Persiste el primer aviso de proximidad de forma idempotente."""
    cursor = con.execute(
        """UPDATE solicitudes_reserva
           SET conductor_cerca_notificada_en = ?
           WHERE id = ? AND estado = 'aceptada'
             AND conductor_cerca_notificada_en IS NULL""",
        (actualizado, solicitud_id),
    )
    return cursor.rowcount == 1


def marcar_conductor_afuera(
    con: sqlite3.Connection, solicitud_id: str, actualizado: str,
) -> bool:
    """Persiste el aviso de llegada solo después del aviso de cercanía."""
    cursor = con.execute(
        """UPDATE solicitudes_reserva
           SET conductor_afuera_notificada_en = ?
           WHERE id = ? AND estado = 'aceptada'
             AND conductor_cerca_notificada_en IS NOT NULL
             AND conductor_afuera_notificada_en IS NULL""",
        (actualizado, solicitud_id),
    )
    return cursor.rowcount == 1

