# Archivo: backend/modulos/historial/casos_uso/limpiar.py
"""Caso de uso transversal para limpiar el historial de una cuenta."""
from __future__ import annotations

from compartido.persistencia import bloquear_recurso, conexion
from modulos.notificaciones.api import limpiar_notificaciones
from modulos.viajes.api import eliminar_solicitudes_cerradas


def limpiar_historial(usuario: dict) -> dict[str, int | bool]:
    """Coordina la limpieza de reservas cerradas y notificaciones en una transacción."""
    usuario_id = usuario["google_id"]
    with conexion() as con:
        bloquear_recurso(con, f"historial:{usuario_id}")
        reservas = eliminar_solicitudes_cerradas(con, usuario_id)
        notificaciones = limpiar_notificaciones(con, usuario_id)
    return {
        "ok": True,
        "reservas_eliminadas": reservas,
        "notificaciones_eliminadas": notificaciones,
    }
