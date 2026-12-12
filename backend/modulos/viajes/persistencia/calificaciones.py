# Archivo: backend/modulos/viajes/persistencia/calificaciones.py
"""Consultas SQL del agregado de calificaciones."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone


VENTANA_CALIFICACION_DIAS = 30


_SQL_PENDIENTES_PASAJERO = """SELECT v.id AS viaje_id, v.origen, v.destino, v.fecha_salida,
    u.google_id AS usuario_id, u.nombre, u.foto, 'conductor' AS rol
    FROM viajes v
    JOIN solicitudes_reserva s ON s.viaje_id = v.id AND s.pasajero_id = ? AND s.estado = 'aceptada'
    JOIN usuarios u ON u.google_id = v.conductor_id
    WHERE v.estado = 'finalizado' AND v.fecha_salida >= ?
      AND NOT EXISTS (
          SELECT 1 FROM calificaciones c WHERE c.viaje_id = v.id
           AND c.autor_id = ? AND c.destinatario_id = v.conductor_id
      ){filtro}
    ORDER BY v.fecha_salida DESC"""
_SQL_PENDIENTES_CONDUCTOR = """SELECT v.id AS viaje_id, v.origen, v.destino, v.fecha_salida,
    u.google_id AS usuario_id, u.nombre, u.foto, 'pasajero' AS rol
    FROM viajes v
    JOIN solicitudes_reserva s ON s.viaje_id = v.id AND s.estado = 'aceptada'
    JOIN usuarios u ON u.google_id = s.pasajero_id
    WHERE v.conductor_id = ? AND v.estado = 'finalizado' AND v.fecha_salida >= ?
      AND NOT EXISTS (
          SELECT 1 FROM calificaciones c WHERE c.viaje_id = v.id
           AND c.autor_id = v.conductor_id AND c.destinatario_id = s.pasajero_id
      ){filtro}
    ORDER BY v.fecha_salida DESC"""


def calificaciones_pendientes(con, uid: str, viaje_id: str | None = None) -> list[dict]:
    """Lista participantes que pueden calificarse dentro de la ventana vigente."""
    limite = (datetime.now(timezone.utc) - timedelta(days=VENTANA_CALIFICACION_DIAS)).isoformat()
    pasajero = _consultar_calificaciones_como_pasajero(con, uid, limite, viaje_id)
    conductor = _consultar_calificaciones_como_conductor(con, uid, limite, viaje_id)
    return [dict(fila) for fila in [*pasajero, *conductor]]


def _consultar_calificaciones_como_pasajero(con, uid: str, limite: str, viaje_id: str | None):
    filtro, extra = _filtro_viaje(viaje_id)
    sql = _SQL_PENDIENTES_PASAJERO.format(filtro=filtro)
    return con.execute(sql, (uid, limite, uid, *extra)).fetchall()


def _consultar_calificaciones_como_conductor(con, uid: str, limite: str, viaje_id: str | None):
    filtro, extra = _filtro_viaje(viaje_id)
    sql = _SQL_PENDIENTES_CONDUCTOR.format(filtro=filtro)
    return con.execute(sql, (uid, limite, *extra)).fetchall()


def _filtro_viaje(viaje_id: str | None) -> tuple[str, tuple]:
    if not viaje_id:
        return "", ()
    return " AND v.id = ?", (viaje_id,)


def ya_califico(con, viaje_id: str, autor_id: str, destinatario_id: str) -> bool:
    """Comprueba si el autor ya calificó al destinatario en ese viaje."""
    return con.execute(
        """SELECT 1 FROM calificaciones
           WHERE viaje_id = ? AND autor_id = ? AND destinatario_id = ?""",
        (viaje_id, autor_id, destinatario_id),
    ).fetchone() is not None


def insertar_calificacion(con, datos: dict) -> None:
    """Guarda una calificación confirmada para un viaje."""
    con.execute(
        """INSERT INTO calificaciones
           (id, viaje_id, autor_id, destinatario_id, rol_destinatario,
            puntaje, comentario, creado)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            datos["id"], datos["viaje_id"], datos["autor_id"],
            datos["destinatario_id"], datos["rol_destinatario"],
            datos["puntaje"], datos["comentario"], datos["creado"],
        ),
    )
